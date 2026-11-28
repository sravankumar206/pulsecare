import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useAuth, type AdminRole } from '../../context/AuthContext';
import { useHealth } from '../../context/HealthContext';
import { apiFetch } from '../../lib/apiClient';
import { FloatingInput, GradientButton, PasswordToggleButton } from '../auth/AuthInputs';
import { HeartbeatLogo } from '../common/AuthFeedback';

interface AdminLoginScreenProps {
  onBackToApp: () => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({ onBackToApp }) => {
  const {
    firebaseUser,
    isAdminAccount,
    loginWithEmail,
    loginWithGoogle,
    logout,
    setAdminSession,
    pushToast,
  } = useAuth();
  const { darkMode, toggleDarkMode } = useHealth();

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [challengeId, setChallengeId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [pendingRole, setPendingRole] = useState<AdminRole>('Admin');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(300);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (step !== 'otp' || secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [step, secondsLeft]);

  const initiateOtpChallenge = async () => {
    setError(null);
    setLoading(true);
    try {
      const resp = await apiFetch('/api/admin/auth/initiate', { method: 'POST' });
      const data = (await resp.json()) as {
        error?: string;
        challengeId?: string;
        maskedEmail?: string;
        role?: AdminRole;
        expiresInSeconds?: number;
        previewOtp?: string;
      };
      if (!resp.ok || !data.challengeId) {
        throw new Error(data.error || 'Unable to initiate Admin 2FA.');
      }
      setChallengeId(data.challengeId);
      setMaskedEmail(data.maskedEmail || 'your verified email');
      setPendingRole(data.role || 'Admin');
      setPreviewOtp(data.previewOtp || null);
      setSecondsLeft(data.expiresInSeconds || 300);
      setOtpInput('');
      setStep('otp');
      pushToast('info', '2FA verification code generated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 8) return;
    setError(null);
    setLoading(true);
    try {
      await loginWithEmail(email, password, false);
      await initiateOtpChallenge();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid admin credentials.');
      setLoading(false);
    }
  };

  const handleGoogleAdmin = async () => {
    setError(null);
    setLoading(true);
    try {
      await loginWithGoogle(false);
      await initiateOtpChallenge();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Admin sign-in failed.');
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otpInput.trim())) return;
    setError(null);
    setLoading(true);
    try {
      const resp = await apiFetch('/api/admin/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ challengeId, otp: otpInput.trim() }),
      });
      const data = (await resp.json()) as {
        error?: string;
        adminToken?: string;
        role?: AdminRole;
        email?: string;
        expiresAt?: string;
      };
      if (!resp.ok || !data.adminToken) {
        throw new Error(data.error || 'OTP verification failed.');
      }
      setAdminSession({
        token: data.adminToken,
        role: data.role || pendingRole,
        email: data.email || firebaseUser?.email || '',
        expiresAt: data.expiresAt || '',
      });
      pushToast('success', `Admin access granted (${data.role || pendingRole}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 dark:bg-[#0F172A]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-gradient-to-tr from-[#00B8D9]/20 to-[#2ECC71]/15 blur-3xl"
      />

      <div className="fixed top-4 left-4 right-4 z-30 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToApp}
          className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2 text-xs font-semibold text-slate-700 backdrop-blur-md hover:bg-white dark:border-slate-800 dark:bg-slate-900/85 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to App
        </button>

        <button
          type="button"
          onClick={toggleDarkMode}
          aria-label="Toggle Theme"
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/85 text-slate-700 backdrop-blur-md hover:bg-white dark:border-slate-800 dark:bg-slate-900/85 dark:text-slate-200"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 w-full max-w-md rounded-[20px] border border-white/60 bg-white/85 p-7 shadow-xl shadow-slate-900/5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/85"
      >
        <div className="flex items-center gap-3">
          <HeartbeatLogo size="md" animate={false} />
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Admin Security Portal
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              RBAC · Two-Factor OTP · Signed JWT
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-[#EF4444]/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-[#EF4444] dark:bg-rose-950/40"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 'credentials' && (
          <div className="mt-5 space-y-4">
            {firebaseUser && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Signed-In Identity
                </p>
                <p className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                  {firebaseUser.email || 'Guest Session'}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {isAdminAccount
                    ? 'Eligible for Admin 2FA challenge'
                    : 'Not authorized for Admin roles — switch account below'}
                </p>

                <div className="mt-3 flex gap-2">
                  {isAdminAccount && (
                    <GradientButton loading={loading} onClick={initiateOtpChallenge}>
                      Send 2FA Verification Code
                    </GradientButton>
                  )}
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap"
                  >
                    Switch Account
                  </button>
                </div>
              </div>
            )}

            {(!firebaseUser || !isAdminAccount) && (
              <>
                <form onSubmit={handleCredentialLogin} className="space-y-3.5" noValidate>
                  <FloatingInput
                    id="admin-email"
                    label="Admin Email"
                    type="email"
                    value={email}
                    onChange={setEmail}
                    autoComplete="email"
                    required
                  />
                  <FloatingInput
                    id="admin-password"
                    label="Password"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={setPassword}
                    autoComplete="current-password"
                    required
                    rightSlot={
                      <PasswordToggleButton
                        visible={showPw}
                        onToggle={() => setShowPw((v) => !v)}
                      />
                    }
                  />
                  <GradientButton
                    type="submit"
                    disabled={!email.includes('@') || password.length < 8}
                    loading={loading}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Lock className="h-4 w-4" />
                      Verify Credentials & Request OTP
                    </span>
                  </GradientButton>
                </form>

                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span className="text-[11px] font-semibold text-slate-400">OR</span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleAdmin}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Mail className="h-4 w-4 text-[#00B8D9]" />
                  Continue with Admin Google Account
                </button>
              </>
            )}
          </div>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#00B8D9]/30 bg-cyan-50/70 p-4 dark:bg-cyan-950/30">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Role: {pendingRole}
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  Expires {mins}:{secs}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                Enter the 6-digit verification code sent to <span className="font-semibold">{maskedEmail}</span>.
              </p>

              {previewOtp && (
                <div className="mt-3 rounded-xl border border-emerald-300/60 bg-white/90 px-3 py-2 text-xs dark:border-emerald-800 dark:bg-slate-900/90">
                  <span className="text-slate-500 dark:text-slate-400">Preview Verification Code: </span>
                  <span className="font-mono font-bold tracking-widest text-[#2ECC71] tabular-nums">
                    {previewOtp}
                  </span>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="admin-otp"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                6-Digit Verification Code
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-10 pr-4 font-mono text-lg font-bold tracking-[0.35em] text-slate-900 tabular-nums focus:border-[#00B8D9] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <GradientButton
              type="submit"
              disabled={otpInput.length !== 6 || secondsLeft === 0}
              loading={loading}
            >
              Verify OTP & Unlock Dashboard
            </GradientButton>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep('credentials')}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Back
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void initiateOtpChallenge()}
                className="font-semibold text-[#00B8D9] hover:underline"
              >
                Resend Code
              </button>
            </div>
          </form>
        )}

        <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-200 pt-4 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-[#2ECC71]" />
          <span>Rate-Limited · Encrypted Audit Trail · Strict RBAC</span>
        </div>
      </motion.div>
    </div>
  );
};
