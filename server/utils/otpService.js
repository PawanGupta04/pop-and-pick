const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { normalizePhone } = require('./phone');

function isConfiguredValue(val) {
  const v = String(val || '').trim();
  return Boolean(v && !v.startsWith('[PASTE_') && !v.includes('placeholder'));
}

function generateNumericOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function isSmtpConfigured() {
  return (
    isConfiguredValue(process.env.SMTP_HOST) &&
    isConfiguredValue(process.env.SMTP_USER) &&
    isConfiguredValue(process.env.SMTP_PASS)
  );
}

async function sendEmailOtp({ to, otp, purpose, name }) {
  if (process.env.NODE_ENV !== 'production') {
    console.info(`[DEV OTP BACKUP] Email (${purpose || 'auth'}) -> ${to}: ${otp}`);
  }

  if (!isSmtpConfigured()) {
    console.warn(
      '[Email Warning]',
      'Email OTP delivery is not configured. Please set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS.'
    );
    console.log(`[Email OTP Backup] ${purpose || 'auth'}: ${otp}`);
    return;
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const isReset = purpose === 'password_reset';
  const isAdminLogin = purpose === 'admin_login';
  const expiryMinutes = isReset ? 10 : 5;
  const actionLabel = isReset
    ? 'reset your POP & PICK password'
    : isAdminLogin
    ? 'sign in to the POP & PICK Admin Control Panel'
    : purpose === 'register'
    ? 'complete your POP & PICK account setup'
    : 'sign in to your POP & PICK account';
  const headingText = isReset
    ? 'Reset your password'
    : isAdminLogin
    ? 'Admin Security Verification'
    : 'Verify your email address';
  const subjectText = isReset
    ? `Your POP & PICK Password Reset Code: ${otp}`
    : isAdminLogin
    ? `POP & PICK Admin Security OTP: ${otp}`
    : `Your POP & PICK Verification Code: ${otp}`;
  const greetingName = name ? `Hi ${name},` : 'Hello,';

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST.trim(),
      port,
      secure: port === 465,
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 4000,
      auth: {
        user: process.env.SMTP_USER.trim(),
        pass: process.env.SMTP_PASS.trim(),
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || `"POP & PICK" <${process.env.SMTP_USER.trim()}>`,
      to,
      subject: subjectText,
      text: `${greetingName}\n\nYour 6-digit verification code to ${actionLabel} is: ${otp}\n\nThis code expires in ${expiryMinutes} minutes. Do not share it with anyone.`,
      html: `
      <div style="font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; max-width: 520px; margin: 0 auto; padding: 28px; background: #0B0C10; color: #F7F5F0; border-radius: 16px; border: 1px solid rgba(255,255,255,0.16);">
        <div style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #E8C99B; font-weight: 700; margin-bottom: 12px;">
          POP &amp; PICK SECURITY
        </div>
        <h2 style="margin: 0 0 10px; font-size: 22px; color: #F7F5F0;">${headingText}</h2>
        <p style="margin: 0 0 20px; font-size: 14px; line-height: 1.6; color: #B8B5AD;">
          ${greetingName} enter the 6-digit verification code below to ${actionLabel}:
        </p>
        <div style="background: rgba(255,255,255,0.06); border: 1px solid rgba(232,201,155,0.4); border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
          <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 32px; font-weight: 700; letter-spacing: 0.25em; color: #F3D9B1;">
            ${otp}
          </span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #B8B5AD;">
          This code expires in ${expiryMinutes} minutes. If you did not request this, you can safely ignore this email.
        </p>
      </div>
      `,
    });
  } catch (err) {
    console.warn('[Email Warning]', err?.message || String(err));
    console.log(`[Email OTP Backup] ${purpose || 'auth'}: ${otp}`);
  }
}

module.exports = {
  isConfiguredValue,
  generateNumericOtp,
  normalizePhone,
  sendEmailOtp,
  isSmtpConfigured,
};
