import React from 'react';
import { motion } from 'motion/react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

interface FloatingInputProps {
  id: string;
  label: string;
  type?: string;
  value: string;
  onChange: (val: string) => void;
  error?: string | null;
  autoComplete?: string;
  required?: boolean;
  rightSlot?: React.ReactNode;
}

export const FloatingInput: React.FC<FloatingInputProps> = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  error,
  autoComplete,
  required,
  rightSlot,
}) => {
  return (
    <div className="space-y-1">
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder=" "
          autoComplete={autoComplete}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`peer w-full rounded-2xl border bg-white/80 px-4 pt-5 pb-2 pr-11 text-sm text-slate-900 outline-none transition-all duration-150 focus:ring-2 dark:bg-slate-900/70 dark:text-white ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/20'
              : 'border-slate-200 focus:border-[#2ECC71] focus:ring-[#2ECC71]/25 dark:border-slate-700 dark:focus:border-[#2ECC71]'
          }`}
        />
        <label
          htmlFor={id}
          className="pointer-events-none absolute left-4 top-3.5 origin-[0] -translate-y-2.5 scale-75 text-xs font-medium text-slate-500 transition-all duration-150 peer-placeholder-shown:translate-y-0 peer-placeholder-shown:scale-100 peer-placeholder-shown:text-sm peer-focus:-translate-y-2.5 peer-focus:scale-75 peer-focus:text-[#2ECC71] dark:text-slate-400"
        >
          {label}
        </label>
        {rightSlot && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightSlot}</div>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="px-1 text-xs font-medium text-[#EF4444]">
          {error}
        </p>
      )}
    </div>
  );
};

export const PasswordToggleButton: React.FC<{
  visible: boolean;
  onToggle: () => void;
}> = ({ visible, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={visible ? 'Hide password' : 'Show password'}
    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2ECC71] dark:hover:text-slate-200"
  >
    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
  </button>
);

export const GradientButton: React.FC<{
  type?: 'button' | 'submit';
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}> = ({ type = 'button', disabled, loading, onClick, children }) => (
  <motion.button
    type={type}
    disabled={disabled || loading}
    onClick={onClick}
    whileTap={disabled || loading ? undefined : { scale: 0.985 }}
    className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#2ECC71] to-[#00B8D9] px-5 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B8D9] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
  >
    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
    <span>{children}</span>
  </motion.button>
);

export const SocialButtons: React.FC<{
  mode: 'login' | 'signup';
  loadingProvider: string | null;
  onGoogle: () => void;
  onApple: () => void;
}> = ({ mode, loadingProvider, onGoogle, onApple }) => {
  const verb = mode === 'login' ? 'Continue' : 'Sign up';
  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        disabled={Boolean(loadingProvider)}
        onClick={onGoogle}
        className="flex min-h-[44px] items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white/90 px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B8D9] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/90 dark:text-white dark:hover:bg-slate-800"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.09 14.97 0 12 0 7.31 0 3.26 2.69 1.27 6.61l3.66 2.84C5.8 6.86 8.65 5 12 5z"
          />
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-2 3.72-4.94 3.72-8.69z"
          />
          <path
            fill="#FBBC05"
            d="M4.93 14.55c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09L1.27 7.53C.46 9.14 0 10.96 0 12.46s.46 3.32 1.27 4.93l3.66-2.84z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.7-2.87c-1.08.72-2.45 1.16-4.23 1.16-3.35 0-6.2-1.86-7.07-4.45l-3.66 2.84C3.26 21.31 7.31 24 12 24z"
          />
        </svg>
        <span className="whitespace-nowrap">
          {loadingProvider === 'google' ? 'Connecting...' : `${verb} with Google`}
        </span>
      </motion.button>

      <motion.button
        type="button"
        whileTap={{ scale: 0.985 }}
        disabled={Boolean(loadingProvider)}
        onClick={onApple}
        className="flex min-h-[44px] items-center justify-center gap-2.5 rounded-2xl border border-slate-900 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00B8D9] disabled:opacity-50 dark:border-slate-700 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
      >
        <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
        </svg>
        <span className="whitespace-nowrap">
          {loadingProvider === 'apple' ? 'Connecting...' : `${verb} with Apple`}
        </span>
      </motion.button>
    </div>
  );
};

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
  colorClass: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score, label: 'Weak', colorClass: 'bg-[#EF4444]' };
  if (score === 2) return { score, label: 'Fair', colorClass: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Good', colorClass: 'bg-[#00B8D9]' };
  return { score, label: 'Strong', colorClass: 'bg-[#22C55E]' };
}
