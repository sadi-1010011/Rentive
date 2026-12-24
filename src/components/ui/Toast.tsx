/**
 * Toast — notification toasts with auto-dismiss.
 */

import React, { useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastData {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

const toastStyles: Record<ToastType, { bg: string; border: string; icon: React.ElementType }> = {
  success: {
    bg: 'bg-green-50 dark:bg-green-950/90',
    border: 'border-green-200 dark:border-green-800',
    icon: CheckCircle2,
  },
  error: {
    bg: 'bg-red-50 dark:bg-red-950/90',
    border: 'border-red-200 dark:border-red-800',
    icon: AlertCircle,
  },
  warning: {
    bg: 'bg-amber-50 dark:bg-amber-950/90',
    border: 'border-amber-200 dark:border-amber-800',
    icon: AlertTriangle,
  },
  info: {
    bg: 'bg-blue-50 dark:bg-blue-950/90',
    border: 'border-blue-200 dark:border-blue-800',
    icon: Info,
  },
};

const toastTextColor: Record<ToastType, string> = {
  success: 'text-green-800 dark:text-green-200',
  error: 'text-red-800 dark:text-red-200',
  warning: 'text-amber-800 dark:text-amber-200',
  info: 'text-blue-800 dark:text-blue-200',
};

const toastIconColor: Record<ToastType, string> = {
  success: 'text-green-600 dark:text-green-400',
  error: 'text-red-600 dark:text-red-400',
  warning: 'text-amber-600 dark:text-amber-400',
  info: 'text-blue-600 dark:text-blue-400',
};

interface ToastItemProps {
  toast: ToastData;
  onDismiss: (id: string) => void;
}

function ToastItem({ toast, onDismiss }: ToastItemProps) {
  const [visible, setVisible] = useState(false);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const styles = toastStyles[toast.type];
  const Icon = styles.icon;
  const isAssertive = toast.type === 'error' || toast.type === 'warning';

  const triggerDismiss = () => {
    setVisible(false);
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    exitTimerRef.current = setTimeout(() => onDismiss(toast.id), 200);
  };

  useEffect(() => {
    const rafId = requestAnimationFrame(() => setVisible(true));

    const timer = setTimeout(() => {
      setVisible(false);
      exitTimerRef.current = setTimeout(() => onDismiss(toast.id), 200);
    }, toast.duration || 4000);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [toast.id, toast.duration, onDismiss]);

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      className={cn(
        'flex items-center gap-3 rounded-xl border px-4 py-3 shadow-lg transition-all duration-200',
        styles.bg,
        styles.border,
        visible ? 'translate-x-0 opacity-100' : 'translate-x-8 opacity-0',
      )}
    >
      <Icon className={cn('h-5 w-5 shrink-0', toastIconColor[toast.type])} />
      <p className={cn('min-w-0 flex-1 text-sm font-medium break-words', toastTextColor[toast.type])}>
        {toast.message}
      </p>
      <button
        type="button"
        onClick={triggerDismiss}
        className={cn(
          'flex min-h-9 min-w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg p-1.5 transition-colors hover:bg-black/5',
          toastTextColor[toast.type],
        )}
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

interface ToastContainerProps {
  toasts: ToastData[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed top-[max(1rem,env(safe-area-inset-top))] right-4 left-4 z-100 flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm">
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastItem toast={toast} onDismiss={onDismiss} />
        </div>
      ))}
    </div>
  );
}
