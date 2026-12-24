/**
 * Button — reusable button component matching Rentive design language.
 * Variants: primary, secondary, ghost, danger
 */

import React from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-brand hover:bg-brand-hover text-brand-contrast shadow-sm border border-brand active:scale-[0.98]',
  secondary:
    'bg-surface dark:bg-surface-muted hover:bg-surface-muted dark:hover:bg-surface-subtle text-brand dark:text-brand-hover border border-edge-strong shadow-sm active:scale-[0.98]',
  ghost:
    'bg-transparent hover:bg-surface-muted dark:hover:bg-surface-subtle text-ink-secondary active:scale-[0.98]',
  danger:
    'bg-danger hover:bg-[#93000a] text-white shadow-sm border border-danger active:scale-[0.98]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5 min-h-9',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2 min-h-11',
  lg: 'px-6 py-3 text-sm rounded-xl gap-2.5 min-h-12',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'focus-visible:ring-brand-accent/60 inline-flex cursor-pointer items-center justify-center font-semibold transition-all duration-150 focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none',
        variantStyles[variant],
        sizeStyles[size],
        (disabled || loading) && 'pointer-events-none cursor-not-allowed opacity-50',
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <svg
          className="h-4 w-4 shrink-0 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
          />
        </svg>
      ) : icon ? (
        icon
      ) : null}
      {children}
    </button>
  );
}
