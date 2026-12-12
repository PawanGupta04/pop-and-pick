const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const OtpVerification = require('../models/OtpVerification');
const { verifyToken, signToken } = require('../middleware/authMiddleware');
const { PRIMARY_ADMIN_EMAIL, isAdminEmail } = require('../utils/adminPromotion');
const {
  generateNumericOtp,
  normalizePhone,
  sendEmailOtp,
} = require('../utils/otpService');

const router = express.Router();
const OTP_TTL_MS = 5 * 60 * 1000;
const RESET_OTP_TTL_MS = 10 * 60 * 1000;
const PUBLIC_ROLES = ['attendee', 'vendor', 'organizer'];

const ACCOUNT_NOT_FOUND_RESPONSE = {
  success: false,
  code: 'ACCOUNT_NOT_FOUND',
  message: 'No account found with these details. Redirecting you to Create Account...',
};

const ADMIN_PORTAL_REQUIRED_RESPONSE = {
  success: false,
  code: 'ADMIN_PORTAL_REQUIRED',
  message: 'Admin accounts cannot sign in here. Please use the dedicated /admin portal.',
};

function isAuthorizedAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return normalized === PRIMARY_ADMIN_EMAIL && isAdminEmail(normalized);
}

function dispatchEmailOtp(options) {
  void sendEmailOtp(options).catch((err) => {
    console.warn('[Email Warning]', err?.message || String(err));
  });
}

async function createAndStoreOtp({
  identifier,
  otp,
  purpose,
  userId = null,
  payload = null,
  ttlMs = OTP_TTL_MS,
}) {
  const otpHash = await bcrypt.hash(String(otp), 10);
  await OtpVerification.deleteMany({ identifier, channel: 'email', purpose });
  return OtpVerification.create({
    identifier,
    channel: 'email',
    otpHash,
    purpose,
    userId,
    payload,
    expiresAt: new Date(Date.now() + ttlMs),
  });
}

async function handleLoginDispatch(req, res, next) {
  try {
    const { email, password, loginMethod } = req.body || {};
    const resolvedMethod = loginMethod || (email && password ? 'password_2fa' : 'email_otp');

    if (resolvedMethod === 'phone_otp') {
      return res.status(400).json({
        message: 'SMS OTP login is disabled. Please sign in using your email.',
      });
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      return res.status(400).json({ message: 'Valid email address is required.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        ...ACCOUNT_NOT_FOUND_RESPONSE,
        prefill: { email: normalizedEmail },
      });
    }

    if (user.role === 'admin' || isAdminEmail(normalizedEmail)) {
      return res.status(403).json(ADMIN_PORTAL_REQUIRED_RESPONSE);
    }

    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'This account has been suspended by an administrator.',
      });
    }

    if (resolvedMethod === 'password_2fa') {
      if (!password) {
        return res.status(400).json({ message: 'Password is required.' });
      }
      if (!user.passwordHash) {
        return res.status(401).json({
          message: 'This account has no password set yet. Use Email OTP or Forgot Password.',
        });
      }
      const passwordMatch = await bcrypt.compare(String(password), user.passwordHash);
      if (!passwordMatch) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }
    }

    const otp = generateNumericOtp();
    await createAndStoreOtp({
      identifier: normalizedEmail,
      otp,
      purpose: 'login',
      userId: user._id,
    });
    dispatchEmailOtp({
      to: normalizedEmail,
      otp,
      purpose: 'login',
      name: user.name,
    });

    return res.json({
      otpRequired: true,
      purpose: 'login',
      loginMethod: resolvedMethod,
      channels: ['email'],
      email: normalizedEmail,
      expiresInSeconds: 300,
      message: '6-digit verification OTP sent to your email address.',
    });
  } catch (err) {
    return next(err);
  }
}

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password, role } = req.body || {};

    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        message: 'Full name, email, mobile number, and password are required.',
      });
    }
    if (String(password).length < 8) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters long.',
      });
    }

    const requestedRole = String(role || 'attendee').trim().toLowerCase();
    if (requestedRole === 'admin') {
      return res.status(403).json({
        message: 'Self-registration as admin is forbidden.',
      });
    }
    if (!PUBLIC_ROLES.includes(requestedRole)) {
      return res.status(400).json({
        message: 'Invalid role. Allowed roles: attendee, vendor, organizer.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (isAdminEmail(normalizedEmail)) {
      return res.status(403).json(ADMIN_PORTAL_REQUIRED_RESPONSE);
    }

    const cleanPhone = normalizePhone(phone);
    if (!/^\d{10}$/.test(cleanPhone)) {
      return res.status(400).json({
        message: 'Please provide a valid 10-digit mobile number.',
      });
    }

    const [existingEmail, existingPhone] = await Promise.all([
      User.findOne({ email: normalizedEmail }),
      User.findOne({ phone: cleanPhone }),
    ]);

    if (existingEmail) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
      });
    }
    if (existingPhone) {
      return res.status(409).json({
        message: 'An account with this mobile number already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const emailOtp = generateNumericOtp();

    await createAndStoreOtp({
      identifier: normalizedEmail,
      otp: emailOtp,
      purpose: 'register',
      payload: {
        name: String(name).trim(),
        email: normalizedEmail,
        phone: cleanPhone,
        passwordHash,
        role: requestedRole,
      },
    });
    dispatchEmailOtp({
      to: normalizedEmail,
      otp: emailOtp,
      purpose: 'register',
      name: String(name).trim(),
    });

    return res.status(200).json({
      otpRequired: true,
      purpose: 'register',
      channels: ['email'],
      email: normalizedEmail,
      phone: cleanPhone,
      expiresInSeconds: 300,
      message: '6-digit verification code sent to your email address.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', handleLoginDispatch);

router.post('/send-otp', (req, res, next) => {
  const purpose = String(req.body?.purpose || 'login').toLowerCase();
  if (purpose !== 'login') {
    return res.status(400).json({ message: "send-otp currently supports 'login' purpose." });
  }
  return handleLoginDispatch(req, res, next);
});

router.post('/verify-otp', async (req, res, next) => {
  try {
    const { purpose, email, emailOtp, otp } = req.body || {};

    if (!['register', 'login'].includes(purpose)) {
      return res.status(400).json({ message: "Verification purpose must be 'register' or 'login'." });
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || emailOtp || '').trim();
    const now = new Date();

    if (!normalizedEmail || !submittedOtp) {
      return res.status(400).json({
        message: 'Email address and 6-digit verification code are required.',
      });
    }

    if (purpose === 'register') {
      const emailRecord = await OtpVerification.findOne({
        identifier: normalizedEmail,
        channel: 'email',
        purpose: 'register',
        expiresAt: { $gt: now },
      });

      if (!emailRecord) {
        return res.status(400).json({
          message: 'OTP session expired or not found. Please request a new code.',
        });
      }

      const emailMatches = await bcrypt.compare(submittedOtp, emailRecord.otpHash);
      if (!emailMatches) {
        return res.status(400).json({ message: 'Invalid Email OTP code.' });
      }

      const regPayload = emailRecord.payload;
      if (!regPayload?.email || !regPayload?.passwordHash) {
        return res.status(400).json({ message: 'Registration payload expired. Please sign up again.' });
      }

      const cleanPhone = normalizePhone(regPayload.phone);
      const [existingEmail, existingPhone] = await Promise.all([
        User.findOne({ email: regPayload.email }),
        cleanPhone ? User.findOne({ phone: cleanPhone }) : null,
      ]);

      if (existingEmail) {
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }
      if (existingPhone) {
        return res.status(409).json({ message: 'An account with this mobile number already exists.' });
      }

      const safeRole = PUBLIC_ROLES.includes(String(regPayload.role || '').toLowerCase())
        ? String(regPayload.role).toLowerCase()
        : 'attendee';
      const isAttendee = safeRole === 'attendee';

      const user = await User.create({
        name: regPayload.name,
        email: regPayload.email,
        ...(cleanPhone ? { phone: cleanPhone } : {}),
        passwordHash: regPayload.passwordHash,
        role: safeRole,
        isVerified: isAttendee,
        verificationStatus: isAttendee ? 'verified' : 'pending',
      });

      await OtpVerification.deleteOne({ _id: emailRecord._id });

      const token = signToken(user);
      return res.status(201).json({
        token,
        user: user.toSafeObject(),
      });
    }

    // purpose === 'login'
    const record = await OtpVerification.findOne({
      identifier: normalizedEmail,
      channel: 'email',
      purpose: 'login',
      expiresAt: { $gt: now },
    });

    if (!record) {
      return res.status(400).json({ message: 'OTP expired or not found. Please request a new code.' });
    }

    const isMatch = await bcrypt.compare(submittedOtp, record.otpHash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid 6-digit verification code.' });
    }

    const user = record.userId
      ? await User.findById(record.userId)
      : await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json(ACCOUNT_NOT_FOUND_RESPONSE);
    }

    if (user.role === 'admin' || isAdminEmail(user.email)) {
      return res.status(403).json(ADMIN_PORTAL_REQUIRED_RESPONSE);
    }

    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'This account has been suspended by an administrator.',
      });
    }

    await OtpVerification.deleteOne({ _id: record._id });
    const token = signToken(user);
    return res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/resend-otp', async (req, res, next) => {
  try {
    const { purpose, email } = req.body || {};
    if (!['register', 'login', 'password_reset', 'admin_login'].includes(purpose)) {
      return res.status(400).json({
        message: "Purpose must be 'register', 'login', 'password_reset', or 'admin_login'.",
      });
    }

    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ message: 'Email is required to resend Email OTP.' });
    }

    if (purpose === 'admin_login' && !isAuthorizedAdminEmail(normalizedEmail)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ADMIN',
        message: 'Access denied. This email is not authorized for Admin access.',
      });
    }

    const existing = await OtpVerification.findOne({
      identifier: normalizedEmail,
      channel: 'email',
      purpose,
    });
    if (!existing) {
      return res.status(400).json({ message: 'Session expired. Please restart authentication.' });
    }

    const ttlMs = purpose === 'password_reset' ? RESET_OTP_TTL_MS : OTP_TTL_MS;
    const newOtp = generateNumericOtp();

    existing.otpHash = await bcrypt.hash(newOtp, 10);
    existing.expiresAt = new Date(Date.now() + ttlMs);
    await existing.save();
    dispatchEmailOtp({
      to: normalizedEmail,
      otp: newOtp,
      purpose,
      name: existing.payload?.name,
    });

    return res.json({
      sent: true,
      expiresInSeconds: Math.round(ttlMs / 1000),
      message: 'A fresh verification code has been dispatched to your email.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'No account found with this email address.',
      });
    }

    const otp = generateNumericOtp();
    await createAndStoreOtp({
      identifier: normalizedEmail,
      otp,
      purpose: 'password_reset',
      userId: user._id,
      payload: { name: user.name },
      ttlMs: RESET_OTP_TTL_MS,
    });
    dispatchEmailOtp({
      to: normalizedEmail,
      otp,
      purpose: 'password_reset',
      name: user.name,
    });

    return res.json({
      success: true,
      email: normalizedEmail,
      expiresInSeconds: 600,
      message: 'A 6-digit password reset code has been sent to your email.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, otp, newPassword, confirmPassword } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || '').trim();
    const passwordValue = String(newPassword || '');

    if (!normalizedEmail || !submittedOtp || !passwordValue) {
      return res.status(400).json({
        message: 'Email, 6-digit reset code, and new password are required.',
      });
    }

    if (passwordValue.length < 8) {
      return res.status(400).json({
        message: 'New password must be at least 8 characters long.',
      });
    }

    if (confirmPassword !== undefined && passwordValue !== String(confirmPassword)) {
      return res.status(400).json({
        message: 'Passwords do not match.',
      });
    }

    const record = await OtpVerification.findOne({
      identifier: normalizedEmail,
      channel: 'email',
      purpose: 'password_reset',
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return res.status(400).json({
        message: 'Reset code expired or not found. Please request a new code.',
      });
    }

    const isMatch = await bcrypt.compare(submittedOtp, record.otpHash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid 6-digit reset code.' });
    }

    const user = record.userId
      ? await User.findById(record.userId)
      : await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(404).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'User account no longer exists.',
      });
    }

    user.passwordHash = await bcrypt.hash(passwordValue, 10);
    await user.save();

    await OtpVerification.deleteOne({ _id: record._id });

    if (user.role === 'admin' || isAdminEmail(user.email)) {
      return res.json({
        success: true,
        adminPortalRequired: true,
        message: 'Password updated. Please sign in through the dedicated /admin portal.',
      });
    }

    const token = signToken(user);
    return res.json({
      success: true,
      token,
      user: user.toSafeObject(),
      message: 'Password reset successful.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ message: 'Admin email and password are required.' });
    }

    if (!isAuthorizedAdminEmail(normalizedEmail)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ADMIN',
        message: 'Access denied. Unauthorized admin email.',
      });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || !user.passwordHash || user.role !== 'admin') {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin credentials.',
      });
    }

    const passwordMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid admin credentials.',
      });
    }

    const adminOtp = generateNumericOtp();
    await createAndStoreOtp({
      identifier: normalizedEmail,
      otp: adminOtp,
      purpose: 'admin_login',
      userId: user._id,
      payload: { name: user.name },
    });
    dispatchEmailOtp({
      to: normalizedEmail,
      otp: adminOtp,
      purpose: 'admin_login',
      name: user.name,
    });

    return res.json({
      success: true,
      otpRequired: true,
      purpose: 'admin_login',
      email: normalizedEmail,
      expiresInSeconds: 300,
      message: '6-digit Admin Security OTP sent to your email.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/verify', async (req, res, next) => {
  try {
    const { email, otp } = req.body || {};
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const submittedOtp = String(otp || '').trim();

    if (!normalizedEmail || !submittedOtp) {
      return res.status(400).json({ message: 'Admin email and 6-digit OTP are required.' });
    }

    if (!isAuthorizedAdminEmail(normalizedEmail)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ADMIN',
        message: 'Access denied. Unauthorized admin email.',
      });
    }

    const record = await OtpVerification.findOne({
      identifier: normalizedEmail,
      channel: 'email',
      purpose: 'admin_login',
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return res.status(400).json({
        message: 'Admin OTP expired or not found. Please restart admin sign-in.',
      });
    }

    const otpMatches = await bcrypt.compare(submittedOtp, record.otpHash);
    if (!otpMatches) {
      return res.status(400).json({
        message: 'Invalid 6-digit Admin Security OTP.',
      });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user || user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ADMIN',
        message: 'Admin account not found or unauthorized.',
      });
    }

    await OtpVerification.deleteOne({ _id: record._id });

    const token = signToken(user);
    return res.json({
      success: true,
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', verifyToken, async (req, res) => {
  return res.json({ user: req.user.toSafeObject() });
});

module.exports = router;
