import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const REGISTER_ROLES = [
  { id: 'attendee', label: 'Attendee', subtitle: 'Discover & order', Icon: ShoppingBag },
  { id: 'vendor', label: 'Vendor', subtitle: 'Run a stall', Icon: Store },
  { id: 'organizer', label: 'Organizer', subtitle: 'Host events', Icon: Calendar },
];

function SixDigitOtpInputs({ value, onChange, idPrefix, autoFocus = false }) {
  const refs = useRef([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  useEffect(() => {
    if (autoFocus) {
      refs.current[0]?.focus();
    }
  }, [autoFocus]);

  const handleDigitChange = (idx, raw) => {
    const clean = raw.replace(/\D/g, '');
    if (clean.length > 1) {
      const pasted = clean.slice(0, 6);
      onChange(pasted);
      const nextIdx = Math.min(5, pasted.length - 1);
      refs.current[nextIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[idx] = clean;
    onChange(next.join(''));
    if (clean && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-6 gap-2">
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          id={`${idPrefix}-${idx}`}
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={d}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          aria-label={`OTP digit ${idx + 1}`}
          className="h-12 w-full rounded-xl bg-off-white/80 dark:bg-pure-white/[0.06] border border-mist dark:border-pure-white/20 text-center font-mono text-title-lg font-semibold text-graphite focus:border-forest focus:bg-pure-white/[0.10] focus:outline-none transition-all duration-150"
        />
      ))}
    </div>
  );
}

export default function AuthExperience({
  initialMode = 'signin',
  initialRole = 'attendee',
  onAuthSuccess,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    login,
    register,
    verifyOtp,
    resendOtp,
    forgotPassword,
    resetPassword,
    getWorkspaceRoute,
  } = useAuth();

  const [authMode, setAuthMode] = useState(initialMode);
  const [usePasswordMode, setUsePasswordMode] = useState(true);

  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpChallenge, setOtpChallenge] = useState(null);
  const [otpInput, setOtpInput] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [forgotPasswordStep, setForgotPasswordStep] = useState(null); // null | 'email' | 'reset'
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [redirectBanner, setRedirectBanner] = useState('');

  useEffect(() => {
    setAuthMode(initialMode);
    setOtpChallenge(null);
    setForgotPasswordStep(null);
    setErrorMessage('');
    setRedirectBanner('');
  }, [initialMode]);

  useEffect(() => {
    if (['attendee', 'vendor', 'organizer'].includes(initialRole)) {
      setSelectedRole(initialRole);
    }
  }, [initialRole]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const finishAuth = (authenticatedUser) => {
    if (onAuthSuccess) {
      onAuthSuccess(authenticatedUser);
      return;
    }
    const targetRoute = getWorkspaceRoute(authenticatedUser.role);
    const fromPath = location.state?.from?.pathname;
    if (
      fromPath &&
      authenticatedUser.role === 'attendee' &&
      !fromPath.startsWith('/vendor') &&
      !fromPath.startsWith('/organizer') &&
      !fromPath.startsWith('/admin')
    ) {
      navigate(fromPath, { replace: true });
    } else {
      navigate(targetRoute, { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setRedirectBanner('');

    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const cleanPhoneDigits = trimmedPhone.replace(/\D/g, '').slice(-10);

    if (authMode === 'signup') {
      if (!fullName.trim()) {
        setErrorMessage('Full name is required.');
        return;
      }
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setErrorMessage('Please enter a valid email address.');
        return;
      }
      if (cleanPhoneDigits.length !== 10) {
        setErrorMessage('Please enter a valid 10-digit mobile number.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters long.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await register({
          name: fullName.trim(),
          email: trimmedEmail,
          phone: cleanPhoneDigits,
          password,
          role: selectedRole,
        });
        if (res.otpRequired) {
          setOtpChallenge(res.challenge);
          setOtpInput('');
          setResendCooldown(30);
          setStatusMessage(
            res.challenge?.message || '6-digit verification code sent to your email address.'
          );
        } else if (res.user) {
          finishAuth(res.user);
        }
      } catch (err) {
        setErrorMessage(err?.message || 'Unable to start account registration.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Sign In (Password + 2FA or Email OTP)
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    let payload;
    if (usePasswordMode) {
      if (password.length < 8) {
        setErrorMessage('Enter your 8+ character password.');
        return;
      }
      payload = { loginMethod: 'password_2fa', email: trimmedEmail, password };
    } else {
      payload = { loginMethod: 'email_otp', email: trimmedEmail };
    }

    setSubmitting(true);
    try {
      const res = await login(payload);
      if (res.otpRequired) {
        setOtpChallenge(res.challenge);
        setOtpInput('');
        setResendCooldown(30);
        setStatusMessage(res.challenge?.message || '6-digit verification code sent.');
      } else if (res.user) {
        finishAuth(res.user);
      }
    } catch (err) {
      if (err?.data?.code === 'ACCOUNT_NOT_FOUND') {
        setAuthMode('signup');
        setRedirectBanner('No account found — switching to Create Account...');
      } else {
        setErrorMessage(err?.message || 'Unable to sign in.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otpChallenge) return;
    setErrorMessage('');
    setStatusMessage('');

    if (otpInput.length !== 6) {
      setErrorMessage('Enter the full 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const authUser = await verifyOtp(
        otpChallenge.purpose === 'register'
          ? {
              purpose: 'register',
              email: otpChallenge.email,
              emailOtp: otpInput,
            }
          : {
              purpose: 'login',
              channel: 'email',
              email: otpChallenge.email,
              otp: otpInput,
            }
      );
      finishAuth(authUser);
    } catch (err) {
      setErrorMessage(err?.message || 'Invalid or expired OTP code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!otpChallenge || resendCooldown > 0 || submitting) return;
    setErrorMessage('');
    setStatusMessage('');
    setSubmitting(true);
    try {
      const res = await resendOtp({
        purpose: otpChallenge.purpose,
        channel: 'email',
        email: otpChallenge.email,
      });
      setResendCooldown(30);
      setStatusMessage(res?.message || 'Fresh verification code sent.');
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to resend OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const openForgotPassword = () => {
    setErrorMessage('');
    setStatusMessage('');
    setRedirectBanner('');
    setResetEmail(email.trim());
    setResetOtp('');
    setNewPassword('');
    setConfirmNewPassword('');
    setForgotPasswordStep('email');
  };

  const handleForgotPasswordRequest = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    const targetEmail = resetEmail.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setErrorMessage('Please enter your registered email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPassword({ email: targetEmail });
      setResetEmail(res?.email || targetEmail);
      setResetOtp('');
      setResendCooldown(30);
      setForgotPasswordStep('reset');
      setStatusMessage(res?.message || 'A 6-digit password reset code has been sent to your email.');
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to send password reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendResetCode = async () => {
    if (resendCooldown > 0 || submitting || !resetEmail.trim()) return;
    setErrorMessage('');
    setStatusMessage('');
    setSubmitting(true);
    try {
      const res = await resendOtp({
        purpose: 'password_reset',
        channel: 'email',
        email: resetEmail.trim(),
      });
      setResendCooldown(30);
      setStatusMessage(res?.message || 'Fresh reset code sent to your email.');
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to resend reset code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    if (resetOtp.length !== 6) {
      setErrorMessage('Please enter the 6-digit reset code from your email.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPassword({
        email: resetEmail.trim(),
        otp: resetOtp,
        newPassword,
        confirmPassword: confirmNewPassword,
      });
      if (res?.adminPortalRequired) {
        setForgotPasswordStep(null);
        setStatusMessage(res.message || 'Admin password updated. Please sign in at /admin.');
        return;
      }
      setForgotPasswordStep(null);
      finishAuth(res.user);
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  if (forgotPasswordStep) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-fade-up">
        <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-mist dark:border-pure-white/10">
          <button
            type="button"
            onClick={() => {
              if (forgotPasswordStep === 'reset') {
                setForgotPasswordStep('email');
              } else {
                setForgotPasswordStep(null);
              }
              setErrorMessage('');
              setStatusMessage('');
            }}
            className="inline-flex items-center gap-1.5 font-label text-label-md text-graphite-muted hover:text-graphite transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{forgotPasswordStep === 'reset' ? 'Change Email' : 'Back to Sign In'}</span>
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-badge-neutral font-mono text-mono-sm text-forest-ink">
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>10m Reset</span>
          </span>
        </div>

        <div>
          <h2 className="font-display text-headline-lg-mobile md:text-headline-md text-graphite">
            {forgotPasswordStep === 'email' ? 'Reset Your Password' : 'Enter Code & New Password'}
          </h2>
          <p className="font-body text-body-sm text-graphite-muted mt-1">
            {forgotPasswordStep === 'email'
              ? 'Enter your registered email address to receive a 6-digit password reset code.'
              : `Enter the 6-digit code sent to ${resetEmail} and choose a new password.`}
          </p>
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-gutter-md py-gutter-sm font-body text-body-sm text-emerald-ink">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-body-sm">{errorMessage}</p>
          </div>
        )}

        {forgotPasswordStep === 'email' ? (
          <form onSubmit={handleForgotPasswordRequest} className="flex flex-col gap-gutter-md" noValidate>
            <div className="flex flex-col gap-1">
              <label htmlFor="forgot-pass-email" className="font-label text-label-md text-graphite">
                Registered Email Address
              </label>
              <input
                id="forgot-pass-email"
                type="email"
                required
                autoFocus
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="name@domain.com"
                className="h-12 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-champagne inline-flex items-center justify-center gap-2 w-full h-12 rounded-full text-label-lg disabled:opacity-50"
            >
              <span>{submitting ? 'Sending Reset Code…' : 'Send Reset Code'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleResetPasswordSubmit} className="flex flex-col gap-gutter-md" noValidate>
              <div className="flex flex-col gap-2">
                <label className="font-label text-label-md text-graphite">
                  6-Digit Reset Code
                </label>
                <SixDigitOtpInputs
                  idPrefix="reset-pass-otp"
                  value={resetOtp}
                  onChange={setResetOtp}
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="reset-new-pass" className="font-label text-label-md text-graphite">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="reset-new-pass"
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full h-11 pl-4 pr-11 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((v) => !v)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-graphite-muted hover:text-graphite"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="reset-confirm-pass" className="font-label text-label-md text-graphite">
                  Confirm Password
                </label>
                <input
                  id="reset-confirm-pass"
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-champagne inline-flex items-center justify-center gap-2 w-full h-12 rounded-full text-label-lg disabled:opacity-50"
              >
                <span>{submitting ? 'Updating Password…' : 'Reset Password & Sign In'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="flex items-center justify-between gap-2 pt-gutter-sm border-t border-mist dark:border-pure-white/10">
              <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Need a fresh reset code?'}
              </span>
              <button
                type="button"
                disabled={resendCooldown > 0 || submitting}
                onClick={handleResendResetCode}
                className="font-label text-label-sm text-forest-ink hover:underline disabled:opacity-40"
              >
                Resend Code
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (otpChallenge) {
    return (
      <div className="flex flex-col gap-gutter-lg animate-fade-up">
        <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-mist dark:border-pure-white/10">
          <button
            type="button"
            onClick={() => {
              setOtpChallenge(null);
              setErrorMessage('');
              setStatusMessage('');
            }}
            className="inline-flex items-center gap-1.5 font-label text-label-md text-graphite-muted hover:text-graphite transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back</span>
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-badge-neutral font-mono text-mono-sm text-forest-ink">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>5m Verification</span>
          </span>
        </div>

        <div>
          <h2 className="font-display text-headline-lg-mobile md:text-headline-md text-graphite">
            {otpChallenge.purpose === 'register' ? 'Verify Your Email' : 'Enter 6-Digit Code'}
          </h2>
          <p className="font-body text-body-sm text-graphite-muted mt-1">
            Sent to {otpChallenge.email}.
          </p>
        </div>

        {statusMessage && (
          <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-gutter-md py-gutter-sm font-body text-body-sm text-emerald-ink">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="font-body text-body-sm">{errorMessage}</p>
          </div>
        )}

        <form onSubmit={handleVerifyOtp} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-2">
            <label className="inline-flex items-center gap-1.5 font-label text-label-md text-graphite">
              <Mail className="w-4 h-4 text-forest" aria-hidden="true" />
              <span>Email Verification Code</span>
            </label>
            <SixDigitOtpInputs
              idPrefix="email-otp"
              value={otpInput}
              onChange={setOtpInput}
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-champagne inline-flex items-center justify-center gap-2 w-full h-12 rounded-full text-label-lg disabled:opacity-50"
          >
            <span>
              {submitting
                ? 'Verifying…'
                : otpChallenge.purpose === 'register'
                ? 'Confirm & Enter Marketplace'
                : 'Verify & Sign In'}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-mist dark:border-pure-white/10">
          <span className="font-mono text-mono-sm text-graphite-muted tabular-nums">
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Need a fresh code?'}
          </span>
          <button
            type="button"
            disabled={resendCooldown > 0 || submitting}
            onClick={handleResend}
            className="font-label text-label-sm text-forest-ink hover:underline disabled:opacity-40"
          >
            Resend Code
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Segmented Header Mode Switch */}
      <div className="flex items-center justify-between gap-gutter-md pb-gutter-sm border-b border-mist dark:border-pure-white/10">
        <div className="flex items-center gap-gutter-lg">
          <button
            type="button"
            onClick={() => {
              setAuthMode('signin');
              setErrorMessage('');
              setRedirectBanner('');
            }}
            className={`pb-2 border-b-2 font-display text-headline-md transition-colors ${
              authMode === 'signin'
                ? 'border-forest text-graphite'
                : 'border-transparent text-graphite-muted hover:text-graphite'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('signup');
              setErrorMessage('');
              setRedirectBanner('');
            }}
            className={`pb-2 border-b-2 font-display text-headline-md transition-colors ${
              authMode === 'signup'
                ? 'border-forest text-graphite'
                : 'border-transparent text-graphite-muted hover:text-graphite'
            }`}
          >
            Create Account
          </button>
        </div>
      </div>

      {/* Sign In Method Toggle: Password + 2FA vs Email OTP */}
      {authMode === 'signin' && (
        <div
          role="tablist"
          aria-label="Choose sign-in method"
          className="grid grid-cols-2 p-1 rounded-full bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15"
        >
          <button
            type="button"
            role="tab"
            aria-selected={usePasswordMode}
            onClick={() => {
              setUsePasswordMode(true);
              setErrorMessage('');
            }}
            className={`inline-flex items-center justify-center gap-2 h-10 rounded-full font-label text-label-md transition-all ${
              usePasswordMode
                ? 'bg-pure-white/[0.14] text-graphite shadow-sm border border-pure-white/20'
                : 'text-graphite-muted hover:text-graphite'
            }`}
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Password</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={!usePasswordMode}
            onClick={() => {
              setUsePasswordMode(false);
              setErrorMessage('');
            }}
            className={`inline-flex items-center justify-center gap-2 h-10 rounded-full font-label text-label-md transition-all ${
              !usePasswordMode
                ? 'bg-pure-white/[0.14] text-graphite shadow-sm border border-pure-white/20'
                : 'text-graphite-muted hover:text-graphite'
            }`}
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            <span>Email OTP</span>
          </button>
        </div>
      )}

      {/* Create Account Role Selector */}
      {authMode === 'signup' && (
        <div className="grid grid-cols-3 gap-2">
          {REGISTER_ROLES.map(({ id, label, subtitle, Icon }) => {
            const active = selectedRole === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedRole(id)}
                aria-pressed={active}
                className={`text-left p-3 rounded-xl flex flex-col gap-1 transition-all ${
                  active
                    ? 'border border-forest bg-forest-tint/60'
                    : 'border border-mist dark:border-pure-white/15 bg-pure-white/[0.03] hover:border-forest/60'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? 'text-forest' : 'text-graphite-muted'}`}
                  aria-hidden="true"
                />
                <span className="font-title text-label-lg text-graphite mt-0.5">{label}</span>
                <span className="font-body text-[11px] text-graphite-muted">{subtitle}</span>
              </button>
            );
          })}
        </div>
      )}

      {statusMessage && (
        <div className="rounded-xl bg-emerald-tint border border-emerald/25 px-gutter-md py-gutter-sm font-body text-body-sm text-emerald-ink">
          {statusMessage}
        </div>
      )}

      {redirectBanner && (
        <div
          role="status"
          className="rounded-xl bg-amber-tint border border-amber-ink/35 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink backdrop-blur-md animate-fade-up"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">{redirectBanner}</p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="font-body text-body-sm">{errorMessage}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm" noValidate>
        {authMode === 'signup' ? (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="auth-full-name" className="font-label text-label-md text-graphite">
                Full Name
              </label>
              <input
                id="auth-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your name or studio"
                className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <div className="flex flex-col gap-1">
                <label htmlFor="auth-reg-email" className="font-label text-label-md text-graphite">
                  Email Address
                </label>
                <input
                  id="auth-reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="auth-reg-phone" className="font-label text-label-md text-graphite">
                  Mobile Number
                </label>
                <input
                  id="auth-reg-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile"
                  className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="auth-reg-pass" className="font-label text-label-md text-graphite">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full h-11 pl-4 pr-11 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-graphite-muted hover:text-graphite"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </>
        ) : usePasswordMode ? (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="auth-pass-email" className="font-label text-label-md text-graphite">
                Email Address
              </label>
              <input
                id="auth-pass-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-pass-input" className="font-label text-label-md text-graphite">
                  Password
                </label>
                <button
                  type="button"
                  onClick={openForgotPassword}
                  className="font-label text-label-sm text-forest-ink hover:underline"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="auth-pass-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full h-11 pl-4 pr-11 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 px-3 inline-flex items-center text-graphite-muted hover:text-graphite"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-1">
            <label htmlFor="auth-login-email" className="font-label text-label-md text-graphite">
              Email Address
            </label>
            <input
              id="auth-login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              className="h-12 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="btn-champagne mt-2 inline-flex items-center justify-center gap-2 w-full h-12 rounded-full text-label-lg disabled:opacity-50"
        >
          <span>
            {submitting
              ? 'Processing…'
              : authMode === 'signup'
              ? 'Send Email OTP & Register'
              : usePasswordMode
              ? 'Sign In & Verify OTP'
              : 'Send Email OTP'}
          </span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
