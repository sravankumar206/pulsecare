import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  MailCheck,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useHealth } from '../../context/HealthContext';
import { HeartbeatLogo } from '../common/AuthFeedback';
import {
  evaluatePasswordStrength,
  FloatingInput,
  GradientButton,
  PasswordToggleButton,
  SocialButtons,
} from './AuthInputs';

export type AuthScreen =
  | 'splash'
  | 'welcome'
  | 'login'
  | 'register'
  | 'forgot'
  | 'verify';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AuthFlowScreens: React.FC<{
  initialScreen?: AuthScreen;
  onOpenAdmin?: () => void;
}> = ({ initialScreen = 'splash', onOpenAdmin }) => {
  const {
    firebaseUser,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
    loginWithApple,
    loginAsGuest,
    sendPasswordReset,
    resendVerificationEmail,
    checkEmailVerified,
    logout,
  } = useAuth();
  const { darkMode, toggleDarkMode } = useHealth();

  const [screen, setScreen] = useState<AuthScreen>(initialScreen);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Register state
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Other' | 'Prefer not to say'>('Female');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  // Sync external initialScreen (e.g. 'verify' when unverified user logs in)
  useEffect(() => {
    if (initialScreen === 'verify') {
      setScreen('verify');
    }
  }, [initialScreen]);

  // Splash auto-advance after 3 seconds
  useEffect(() => {
    if (screen !== 'splash') return;
    const timer = setTimeout(() => {
      setScreen('welcome');
    }, 3000);
    return () => clearTimeout(timer);
  }, [screen]);

  const loginEmailValid = EMAIL_REGEX.test(loginEmail.trim());
  const loginPwValid = loginPassword.length >= 8;
  const loginEmailError =
    loginEmail.length > 0 && !loginEmailValid ? 'Enter a valid email address.' : null;
  const loginPwError =
    loginPassword.length > 0 && !loginPwValid ? 'Password must be at least 8 characters.' : null;

  const regStrength = evaluatePasswordStrength(regPassword);
  const regEmailValid = EMAIL_REGEX.test(regEmail.trim());
  const regPwValid = regPassword.length >= 8;
  const regMatch = regPassword === confirmPassword && confirmPassword.length > 0;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmailValid || !loginPwValid) return;
    setFormError(null);
    setLoading(true);
    try {
      await loginWithEmail(loginEmail, loginPassword, rememberMe);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !regEmailValid || !regPwValid || !regMatch || !acceptedPrivacy) {
      return;
    }
    setFormError(null);
    setLoading(true);
    try {
      await registerWithEmail({
        fullName,
        email: regEmail,
        password: regPassword,
        phone: phone || undefined,
        dob,
        gender,
      });
      setScreen('verify');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!EMAIL_REGEX.test(forgotEmail.trim())) return;
    setFormError(null);
    setLoading(true);
    try {
      await sendPasswordReset(forgotEmail);
      setForgotSent(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send reset link.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setFormError(null);
    setSocialLoading('google');
    try {
      await loginWithGoogle(rememberMe);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleApple = async () => {
    setFormError(null);
    setSocialLoading('apple');
    try {
      await loginWithApple(rememberMe);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Apple sign-in failed.');
    } finally {
      setSocialLoading(null);
    }
  };

  const handleGuest = async () => {
    setFormError(null);
    setSocialLoading('guest');
    try {
      await loginAsGuest();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Guest sign-in failed.');
    } finally {
      setSocialLoading(null);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-4 py-10 dark:bg-[#0F172A]">
      {/* Subtle Ambient Healthcare Gradient Mesh */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-gradient-to-tr from-[#2ECC71]/20 to-[#00B8D9]/20 blur-3xl"
      />

      {/* Top Theme Toggle */}
      <div className="fixed top-4 left-4 z-30">
        <button
          type="button"
          onClick={toggleDarkMode}
          aria-label="Toggle Light or Dark Theme"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/80 text-slate-700 shadow-sm backdrop-blur-md hover:bg-white dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {/* 1. SPLASH SCREEN */}
        {screen === 'splash' && (
          <motion.div
            key="splash"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.45 }}
            className="relative z-10 flex flex-col items-center text-center"
          >
            <HeartbeatLogo size="lg" animate />
            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              AI Health Assistant
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your Personal AI Health Companion
            </p>
            <button
              type="button"
              onClick={() => setScreen('login')}
              className="mt-8 rounded-2xl border border-slate-200 bg-white/80 px-5 py-2 text-xs font-semibold text-slate-700 backdrop-blur-md hover:bg-white dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-200"
            >
              Continue to Login
            </button>
          </motion.div>
        )}

        {/* 2. WELCOME SCREEN */}
        {screen === 'welcome' && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="relative z-10 w-full max-w-md rounded-[20px] border border-white/60 bg-white/85 p-8 text-center shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <div className="mx-auto flex h-36 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-[#2ECC71]/15 via-[#00B8D9]/10 to-transparent">
              <svg viewBox="0 0 220 120" className="h-28 w-52" aria-hidden="true">
                <circle cx="110" cy="60" r="46" className="fill-[#2ECC71]/15" />
                <circle cx="110" cy="60" r="32" className="fill-[#00B8D9]/20" />
                <path
                  d="M66 62h24l10-22 14 40 12-26 8 8h22"
                  fill="none"
                  stroke="#2ECC71"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <h1 className="mt-6 font-display text-2xl font-bold text-slate-900 dark:text-white">
              AI Health Assistant
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Analyze clinical reports, track daily habits, manage family wellness, and get instant guidance with private, encrypted health profiles.
            </p>

            <div className="mt-7 space-y-3">
              <GradientButton onClick={() => setScreen('register')}>
                Get Started
              </GradientButton>
              <button
                type="button"
                onClick={() => setScreen('login')}
                className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-white/70 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Already have an account? Login
              </button>
            </div>
          </motion.div>
        )}

        {/* 3. LOGIN SCREEN */}
        {screen === 'login' && (
          <motion.div
            key="login"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-md rounded-[20px] border border-white/60 bg-white/85 p-7 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <div className="flex items-center gap-3">
              <HeartbeatLogo size="md" animate={false} />
              <div>
                <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  Sign In
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  AI Health Assistant · Secure Access
                </p>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-[#EF4444]/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#EF4444] dark:bg-rose-950/40"
              >
                <p>{formError}</p>
                {formError.includes('Domain Not Authorized') && typeof window !== 'undefined' && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(window.location.hostname);
                    }}
                    className="mt-2 inline-flex items-center rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
                  >
                    Copy domain: {window.location.hostname}
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="mt-5 space-y-3.5" noValidate>
              <FloatingInput
                id="login-email"
                label="Email address"
                type="email"
                value={loginEmail}
                onChange={setLoginEmail}
                error={loginEmailError}
                autoComplete="email"
                required
              />

              <FloatingInput
                id="login-password"
                label="Password (min 8 chars)"
                type={showLoginPw ? 'text' : 'password'}
                value={loginPassword}
                onChange={setLoginPassword}
                error={loginPwError}
                autoComplete="current-password"
                required
                rightSlot={
                  <PasswordToggleButton
                    visible={showLoginPw}
                    onToggle={() => setShowLoginPw((v) => !v)}
                  />
                }
              />

              <div className="flex items-center justify-between text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#2ECC71]"
                  />
                  Remember Me
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setForgotSent(false);
                    setScreen('forgot');
                  }}
                  className="font-semibold text-[#00B8D9] hover:underline"
                >
                  Forgot Password?
                </button>
              </div>

              <GradientButton
                type="submit"
                disabled={!loginEmailValid || !loginPwValid}
                loading={loading}
              >
                Login
              </GradientButton>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-[11px] font-semibold text-slate-400">OR</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <SocialButtons
              mode="login"
              loadingProvider={socialLoading}
              onGoogle={handleGoogle}
              onApple={handleApple}
            />

            <button
              type="button"
              disabled={Boolean(socialLoading)}
              onClick={handleGuest}
              className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <UserRound className="h-3.5 w-3.5" />
              {socialLoading === 'guest' ? 'Starting Guest Session...' : 'Continue as Guest'}
            </button>

            <div className="mt-5 border-t border-slate-200 pt-4 text-center dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setScreen('register');
                }}
                className="text-xs font-semibold text-slate-700 hover:text-[#2ECC71] dark:text-slate-300"
              >
                New here? <span className="text-[#2ECC71]">Create Account</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* 4. REGISTER SCREEN */}
        {screen === 'register' && (
          <motion.div
            key="register"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-md rounded-[20px] border border-white/60 bg-white/85 p-7 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setScreen('login');
              }}
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </button>

            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Create Account
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Start your private AI health profile
            </p>

            {formError && (
              <div
                role="alert"
                className="mt-3 rounded-2xl border border-[#EF4444]/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#EF4444] dark:bg-rose-950/40"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleRegisterSubmit} className="mt-4 space-y-3" noValidate>
              <FloatingInput
                id="reg-name"
                label="Full Name"
                value={fullName}
                onChange={setFullName}
                autoComplete="name"
                required
              />

              <FloatingInput
                id="reg-email"
                label="Email Address"
                type="email"
                value={regEmail}
                onChange={setRegEmail}
                error={regEmail.length > 0 && !regEmailValid ? 'Enter a valid email address.' : null}
                autoComplete="email"
                required
              />

              <FloatingInput
                id="reg-password"
                label="Password (min 8 chars)"
                type={showRegPw ? 'text' : 'password'}
                value={regPassword}
                onChange={setRegPassword}
                error={regPassword.length > 0 && !regPwValid ? 'Minimum 8 characters required.' : null}
                autoComplete="new-password"
                required
                rightSlot={
                  <PasswordToggleButton
                    visible={showRegPw}
                    onToggle={() => setShowRegPw((v) => !v)}
                  />
                }
              />

              {regPassword.length > 0 && (
                <div className="space-y-1 px-1">
                  <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${regStrength.colorClass}`}
                      style={{ width: `${(regStrength.score / 4) * 100}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Password Strength: <span className="font-semibold">{regStrength.label}</span>
                  </p>
                </div>
              )}

              <FloatingInput
                id="reg-confirm"
                label="Confirm Password"
                type={showRegPw ? 'text' : 'password'}
                value={confirmPassword}
                onChange={setConfirmPassword}
                error={
                  confirmPassword.length > 0 && regPassword !== confirmPassword
                    ? 'Passwords do not match.'
                    : null
                }
                autoComplete="new-password"
                required
              />

              <FloatingInput
                id="reg-phone"
                label="Phone Number (Optional)"
                type="tel"
                value={phone}
                onChange={setPhone}
                autoComplete="tel"
              />

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="reg-dob" className="block text-[11px] font-medium text-slate-500">
                    Date of Birth
                  </label>
                  <input
                    id="reg-dob"
                    type="date"
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="reg-gender" className="block text-[11px] font-medium text-slate-500">
                    Gender
                  </label>
                  <select
                    id="reg-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value as typeof gender)}
                    className="mt-1 w-full rounded-2xl border border-slate-200 bg-white/80 px-3 py-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={acceptedPrivacy}
                  onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-[#2ECC71]"
                />
                <span>
                  I accept the <span className="font-semibold text-slate-900 dark:text-white">Privacy Policy</span> and encrypted health data terms.
                </span>
              </label>

              <GradientButton
                type="submit"
                disabled={!fullName.trim() || !regEmailValid || !regPwValid || !regMatch || !acceptedPrivacy}
                loading={loading}
              >
                Create Account
              </GradientButton>
            </form>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-[11px] font-semibold text-slate-400">OR</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <SocialButtons
              mode="signup"
              loadingProvider={socialLoading}
              onGoogle={handleGoogle}
              onApple={handleApple}
            />
          </motion.div>
        )}

        {/* 5. FORGOT PASSWORD SCREEN */}
        {screen === 'forgot' && (
          <motion.div
            key="forgot"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-md rounded-[20px] border border-white/60 bg-white/85 p-7 shadow-xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <button
              type="button"
              onClick={() => setScreen('login')}
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Login
            </button>

            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Reset Password
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Enter your registered email and we will send a secure reset link.
            </p>

            {formError && (
              <div role="alert" className="mt-3 rounded-2xl bg-rose-50 px-3.5 py-2.5 text-xs text-[#EF4444]">
                {formError}
              </div>
            )}

            {forgotSent ? (
              <div className="mt-5 space-y-4 rounded-2xl border border-[#22C55E]/30 bg-emerald-50/70 p-4 text-center dark:bg-emerald-950/30">
                <CheckCircle2 className="mx-auto h-9 w-9 text-[#22C55E]" />
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Reset Link Sent
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Check <span className="font-semibold">{forgotEmail}</span> for instructions to reset your password.
                </p>
                <GradientButton onClick={() => setScreen('login')}>
                  Back to Login
                </GradientButton>
              </div>
            ) : (
              <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
                <FloatingInput
                  id="forgot-email"
                  label="Email Address"
                  type="email"
                  value={forgotEmail}
                  onChange={setForgotEmail}
                  autoComplete="email"
                  required
                />
                <GradientButton
                  type="submit"
                  disabled={!EMAIL_REGEX.test(forgotEmail.trim())}
                  loading={loading}
                >
                  Send Reset Link
                </GradientButton>
              </form>
            )}
          </motion.div>
        )}

        {/* 6. EMAIL VERIFICATION SCREEN */}
        {screen === 'verify' && (
          <motion.div
            key="verify"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 w-full max-w-md rounded-[20px] border border-white/60 bg-white/85 p-8 text-center shadow-xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2ECC71]/20 to-[#00B8D9]/20 text-[#2ECC71]">
              <MailCheck className="h-8 w-8" />
            </div>

            <h1 className="mt-5 font-display text-xl font-bold text-slate-900 dark:text-white">
              Check your inbox
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              We sent a verification link to{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {firebaseUser?.email || regEmail}
              </span>
              . Click the link in your email to unlock your protected health dashboard.
            </p>

            <div className="mt-6 space-y-2.5">
              <GradientButton
                loading={loading}
                onClick={async () => {
                  setLoading(true);
                  try {
                    await checkEmailVerified();
                  } finally {
                    setLoading(false);
                  }
                }}
              >
                Continue after verification
              </GradientButton>

              <button
                type="button"
                onClick={() => void resendVerificationEmail()}
                className="w-full min-h-[42px] rounded-2xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Resend Email
              </button>

              <button
                type="button"
                onClick={async () => {
                  await logout();
                  setScreen('register');
                }}
                className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Change Email
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#2ECC71]" />
          <span>Firebase Auth · Encrypted Session · HIPAA-Inspired Privacy Controls</span>
        </span>
        {onOpenAdmin && (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="font-semibold text-[#00B8D9] hover:underline"
            >
              Admin Portal
            </button>
          </>
        )}
      </div>
    </div>
  );
};
