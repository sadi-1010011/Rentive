/**
 * Input — form input component supporting both react-hook-form register() and controlled props.
 * Supports text, email, tel, number, password, date, select, and textarea.
 */

import React, { useId } from 'react';
import type { UseFormRegisterReturn, FieldError } from 'react-hook-form';
import { cn } from '@/lib/utils';

interface InputProps {
  label: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'password' | 'date' | 'url';
  name?: string;
  value?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  error?: FieldError;
  required?: boolean;
  registration?: UseFormRegisterReturn;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
  min?: string | number;
  max?: string | number;
  step?: string | number;
  icon?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export function Input({
  label,
  type = 'text',
  name,
  value,
  onChange,
  placeholder,
  error,
  required = false,
  registration,
  className,
  inputClassName,
  disabled = false,
  min,
  max,
  step,
  icon,
  rightAdornment,
}: InputProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={inputId}
        className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase"
      >
        {label}
        {required && (
          <span className="text-danger ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative">
        {icon && (
          <div className="text-ink-faint pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
            {icon}
          </div>
        )}
        <input
          id={inputId}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          min={min}
          max={max}
          step={step}
          aria-required={required}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'bg-surface-field text-ink placeholder-ink-faint w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition-all',
            'focus:ring-focus focus:ring-offset-surface focus:border-brand focus:bg-surface focus:ring-2 focus:ring-offset-1 focus:outline-none',
            Boolean(icon) && 'pl-11',
            Boolean(rightAdornment) && 'pr-11',
            error ? 'border-danger' : 'border-edge-strong',
            disabled && 'bg-surface-muted cursor-not-allowed opacity-50',
            inputClassName,
          )}
          {...registration}
        />
        {rightAdornment && (
          <div className="absolute inset-y-0 right-0 flex items-center pr-3">{rightAdornment}</div>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-danger mt-1 text-xs" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}

interface SelectInputProps {
  label: string;
  name?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  error?: FieldError;
  required?: boolean;
  registration?: UseFormRegisterReturn;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}

export function SelectInput({
  label,
  name,
  value,
  onChange,
  options,
  error,
  required = false,
  registration,
  className,
  disabled = false,
  placeholder,
}: SelectInputProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={inputId}
        className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase"
      >
        {label}
        {required && (
          <span className="text-danger ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <select
        id={inputId}
        name={name}
        value={value}
        onChange={onChange}
        disabled={disabled}
        required={required}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'bg-surface-field text-ink w-full rounded-xl border px-4 py-2.5 text-sm font-medium transition-all',
          'focus:ring-focus focus:ring-offset-surface focus:border-brand focus:bg-surface focus:ring-2 focus:ring-offset-1 focus:outline-none',
          error ? 'border-danger' : 'border-edge-strong',
          disabled && 'bg-surface-muted cursor-not-allowed opacity-50',
        )}
        {...registration}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className="text-danger mt-1 text-xs" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}

interface TextareaProps {
  label: string;
  name?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  error?: FieldError;
  required?: boolean;
  registration?: UseFormRegisterReturn;
  className?: string;
  rows?: number;
  disabled?: boolean;
}

export function Textarea({
  label,
  name,
  value,
  onChange,
  placeholder,
  error,
  required = false,
  registration,
  className,
  rows = 3,
  disabled = false,
}: TextareaProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={inputId}
        className="text-ink-muted ml-0.5 block text-[11px] font-bold tracking-wider uppercase"
      >
        {label}
        {required && (
          <span className="text-danger ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <textarea
        id={inputId}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        required={required}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? errorId : undefined}
        className={cn(
          'bg-surface-field text-ink placeholder-ink-faint w-full resize-none rounded-xl border px-4 py-2.5 text-sm font-medium transition-all',
          'focus:ring-focus focus:ring-offset-surface focus:border-brand focus:bg-surface focus:ring-2 focus:ring-offset-1 focus:outline-none',
          error ? 'border-danger' : 'border-edge-strong',
          disabled && 'bg-surface-muted cursor-not-allowed opacity-50',
        )}
        {...registration}
      />
      {error && (
        <p id={errorId} className="text-danger mt-1 text-xs" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}
