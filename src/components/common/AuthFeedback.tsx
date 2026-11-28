import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastItem } from '../../context/AuthContext';

export const HeartbeatLogo: React.FC<{ size?: 'md' | 'lg'; animate?: boolean }> = ({
  size = 'md',
  animate = true,
}) => {
  const dim = size === 'lg' ? 'h-20 w-20' : 'h-12 w-12';
  return (
    <div
      className={`relative flex ${dim} items-center justify-center rounded-2xl bg-gradient-to-br from-[#2ECC71] to-[#00B8D9] text-white shadow-lg shadow-emerald-500/25`}
    >
      <svg
        viewBox="0 0 48 48"
        className={`${size === 'lg' ? 'h-11 w-11' : 'h-7 w-7'} ${animate ? 'animate-pulse' : ''}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 25h8l4-10 6 18 5-13 4 5h9" />
      </svg>
    </div>
  );
};

export const ToastStack: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs font-medium shadow-lg backdrop-blur-md ${
            toast.type === 'success'
              ? 'border-[#22C55E]/30 bg-white/95 text-slate-900 dark:bg-slate-900/95 dark:text-white'
              : toast.type === 'error'
              ? 'border-[#EF4444]/40 bg-rose-50/95 text-rose-900 dark:bg-rose-950/90 dark:text-rose-100'
              : 'border-[#00B8D9]/30 bg-white/95 text-slate-800 dark:bg-slate-900/95 dark:text-slate-100'
          }`}
        >
          {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />}
          {toast.type === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />}
          {toast.type === 'info' && <Info className="h-4 w-4 shrink-0 text-[#00B8D9]" />}
          <span className="flex-1 leading-relaxed">{toast.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="rounded-lg p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const AuthSkeletonLoader: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-[#0F172A]">
    <div className="w-full max-w-md space-y-5 rounded-[20px] border border-slate-200/80 bg-white/80 p-8 shadow-xl backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/80">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-2 flex-1">
          <div className="h-4 w-36 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-48 animate-pulse rounded bg-slate-100 dark:bg-slate-800/70" />
        </div>
      </div>
      <div className="h-11 w-full animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      <div className="h-11 w-full animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
      <div className="h-11 w-full animate-pulse rounded-2xl bg-emerald-500/20" />
    </div>
  </div>
);

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-[#0F172A]">
          <div className="max-w-md rounded-[20px] border border-rose-200 bg-white p-6 text-center shadow-lg dark:border-rose-900 dark:bg-slate-900">
            <AlertCircle className="mx-auto h-10 w-10 text-[#EF4444]" />
            <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h2>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 break-words">
              {this.state.errorMessage || 'An unexpected application error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-gradient-to-r from-[#2ECC71] to-[#00B8D9] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
