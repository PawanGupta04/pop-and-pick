import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';

function SixDigitOtpInputs({ value, onChange, autoFocus = false }) {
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
          id={`admin-otp-${idx}`}
          type="text"
          inputMode="numeric"
          maxLength={6}
          value={d}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          aria-label={`Admin OTP digit ${idx + 1}`}
          className="h-12 w-full rounded-xl bg-off-white/80 dark:bg-pure-white/[0.06] border border-mist dark:border-pure-white/20 text-center font-mono text-title-lg font-semibold text-graphite focus:border-forest focus:bg-pure-white/[0.10] focus:outline-none transition-all duration-150"
        />
      ))}
    </div>
  );
}

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, adminLogin, adminVerify, resendOtp, logout, getWorkspaceRoute } =
    useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [otpStep, setOtpStep] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const isAuthorizedAdmin =
    isAuthenticated &&
    user?.role === 'admin' &&
    user?.email?.toLowerCase() === 'pawanprasadgupta821@gmail.com';

  useEffect(() => {
    if (isAuthorizedAdmin) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAuthorizedAdmin, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@') || !password) {
      setErrorMessage('Authorized admin email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminLogin({ email: trimmedEmail, password });
      if (res?.otpRequired) {
        setOtpStep(true);
        setOtpInput('');
        setResendCooldown(30);
        setStatusMessage(
          res.message || '6-digit Admin Security OTP sent to your email.'
        );
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Admin authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    if (otpInput.length !== 6) {
      setErrorMessage('Enter the 6-digit verification code sent to your admin email.');
      return;
    }

    setSubmitting(true);
    try {
      const authenticatedAdmin = await adminVerify({
        email: email.trim(),
        otp: otpInput,
      });
      if (authenticatedAdmin) {
        navigate('/admin/dashboard', { replace: true });
      }
    } catch (err) {
      setErrorMessage(err?.message || 'Invalid or expired admin verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || submitting || !email.trim()) return;
    setErrorMessage('');
    setStatusMessage('');
    setSubmitting(true);
    try {
      const res = await resendOtp({
        purpose: 'admin_login',
        channel: 'email',
        email: email.trim(),
      });
      setResendCooldown(30);
      setStatusMessage(res?.message || 'Fresh admin verification code sent.');
    } catch (err) {
      setErrorMessage(err?.message || 'Unable to resend admin verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <Navbar />

      <main className="flex-1 flex items-center justify-center py-gutter-xl md:py-section-sm px-gutter-md">
        <div className="w-full max-w-md glass-panel rounded-2xl p-gutter-lg md:p-gutter-xl shadow-subtle animate-fade-up flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-mist dark:border-pure-white/10">
            <span className="inline-flex items-center gap-2 font-display text-title-lg tracking-wide text-forest-ink">
              <ShieldCheck className="w-5 h-5 text-forest" aria-hidden="true" />
              <span>Admin Access</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-badge-neutral font-mono text-mono-sm text-forest-ink">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Restricted</span>
            </span>
          </div>

          {isAuthenticated && user && user.role !== 'admin' ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="font-body text-body-sm">
                  You are currently signed in as <strong className="capitalize">{user.role}</strong> ({user.email}). Sign out to authenticate with an authorized Admin account.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => logout()}
                  className="btn-champagne inline-flex items-center justify-center gap-2 w-full h-11 rounded-full text-label-lg"
                >
                  <span>Sign Out &amp; Continue to Admin Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate(getWorkspaceRoute(user.role))}
                  className="glass-badge-neutral inline-flex items-center justify-center w-full h-11 rounded-full font-label text-label-md text-graphite hover:border-forest"
                >
                  Return to {user.workspaceLabel}
                </button>
              </div>
            </div>
          ) : otpStep ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(false);
                    setErrorMessage('');
                    setStatusMessage('');
                  }}
                  className="inline-flex items-center gap-1.5 font-label text-label-md text-graphite-muted hover:text-graphite transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Back</span>
                </button>
                <span className="font-mono text-mono-sm text-graphite-muted">5m Email 2FA</span>
              </div>

              <div>
                <h1 className="font-display text-headline-md text-graphite">Verify Admin OTP</h1>
                <p className="font-body text-body-sm text-graphite-muted mt-1">
                  Enter the 6-digit code dispatched to {email.trim().toLowerCase()}.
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

              <form onSubmit={handleOtpSubmit} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-2">
                  <label className="inline-flex items-center gap-1.5 font-label text-label-md text-graphite">
                    <Mail className="w-4 h-4 text-forest" aria-hidden="true" />
                    <span>6-Digit Email Verification Code</span>
                  </label>
                  <SixDigitOtpInputs value={otpInput} onChange={setOtpInput} autoFocus />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-champagne inline-flex items-center justify-center gap-2 w-full h-12 rounded-full text-label-lg disabled:opacity-50"
                >
                  <span>{submitting ? 'Verifying…' : 'Enter Admin Control Panel'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 pt-gutter-sm border-t border-mist dark:border-pure-white/10">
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
          ) : (
            <div className="flex flex-col gap-gutter-md">
              <div>
                <h1 className="font-display text-headline-md text-graphite">
                  Admin Control Sign In
                </h1>
                <p className="font-body text-body-sm text-graphite-muted mt-1">
                  Authorized owner accounts only. Verified via Email, Password, and 6-digit Email OTP.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-amber-tint border border-amber-ink/30 px-gutter-md py-gutter-sm flex items-start gap-2 text-amber-ink"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="font-body text-body-sm">{errorMessage}</p>
                </div>
              )}

              <form onSubmit={handleCredentialsSubmit} className="flex flex-col gap-gutter-sm" noValidate>
                <div className="flex flex-col gap-1">
                  <label htmlFor="admin-email" className="font-label text-label-md text-graphite">
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoFocus
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@domain.com"
                    className="h-11 px-4 rounded-xl bg-off-white/70 dark:bg-pure-white/[0.05] border border-mist dark:border-pure-white/15 font-body text-body-md text-graphite placeholder:text-graphite-muted focus:border-forest focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="admin-password" className="font-label text-label-md text-graphite">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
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

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-champagne mt-2 inline-flex items-center justify-center gap-2 w-full h-12 rounded-full text-label-lg disabled:opacity-50"
                >
                  <span>{submitting ? 'Verifying Credentials…' : 'Verify & Send Admin OTP'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
