/**
 * Input — form input component wrapping react-hook-form register().
 * Supports text, email, tel, number, select, and textarea.
 */

import React from 'react';
import type { UseFormRegisterReturn, FieldError } from 'react-hook-form';
import { cn } from '@/lib/utils';

interface InputProps {
  label: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'password' | 'date';
  placeholder?: string;
  error?: FieldError;
  required?: boolean;
  registration?: UseFormRegisterReturn;
  className?: string;
  disabled?: boolean;
}

export function Input({
  label,
  type = 'text',
  placeholder,
  error,
  required = false,
  registration,
  className,
  disabled = false,
}: InputProps) {
  const inputId = `input-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={inputId} className="block text-xs font-semibold text-[#4d4635] tracking-wide">
        {label}
        {required && <span className="ml-0.5 text-[#ba1a1a]" aria-hidden="true">*</span>}
      </label>
      <input
        id={inputId}
        type={type}
        placeholder={placeholder}
        disabled={disabled}
        aria-required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn(
          'w-full px-4 py-2.5 rounded-xl bg-[#f4f3f1] border text-sm text-[#1a1c1a] placeholder-[#999] transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37]',
          error ? 'border-[#ba1a1a]' : 'border-[#efeeeb]',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
        {...registration}
      />
      {error && (
        <p id={`${inputId}-error`} className="text-xs text-[#ba1a1a] mt-1" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}

interface SelectInputProps {
  label: string;
  options: Array<{ value: string; label: string }>;
  error?: FieldError;
  required?: boolean;
  registration?: UseFormRegisterReturn;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}

export function SelectInput({
  label,
  options,
  error,
  required = false,
  registration,
  className,
  disabled = false,
  placeholder,
}: SelectInputProps) {
  const inputId = `select-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={inputId} className="block text-xs font-semibold text-[#4d4635] tracking-wide">
        {label}
        {required && <span className="ml-0.5 text-[#ba1a1a]" aria-hidden="true">*</span>}
      </label>
      <select
        id={inputId}
        disabled={disabled}
        aria-required={required}
        aria-invalid={!!error}
        className={cn(
          'w-full px-4 py-2.5 rounded-xl bg-[#f4f3f1] border text-sm text-[#1a1c1a] transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37]',
          error ? 'border-[#ba1a1a]' : 'border-[#efeeeb]',
          disabled && 'opacity-50 cursor-not-allowed',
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
        <p className="text-xs text-[#ba1a1a] mt-1" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}

interface TextareaProps {
  label: string;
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
  placeholder,
  error,
  required = false,
  registration,
  className,
  rows = 3,
  disabled = false,
}: TextareaProps) {
  const inputId = `textarea-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={inputId} className="block text-xs font-semibold text-[#4d4635] tracking-wide">
        {label}
        {required && <span className="ml-0.5 text-[#ba1a1a]" aria-hidden="true">*</span>}
      </label>
      <textarea
        id={inputId}
        placeholder={placeholder}
        rows={rows}
        disabled={disabled}
        aria-required={required}
        aria-invalid={!!error}
        className={cn(
          'w-full px-4 py-2.5 rounded-xl bg-[#f4f3f1] border text-sm text-[#1a1c1a] placeholder-[#999] transition-colors resize-none',
          'focus:outline-none focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37]',
          error ? 'border-[#ba1a1a]' : 'border-[#efeeeb]',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
        {...registration}
      />
      {error && (
        <p className="text-xs text-[#ba1a1a] mt-1" role="alert">
          {error.message}
        </p>
      )}
    </div>
  );
}
