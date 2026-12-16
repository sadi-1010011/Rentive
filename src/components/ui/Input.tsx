/**
 * Input — form input component supporting both react-hook-form register() and controlled props.
 * Supports text, email, tel, number, password, date, select, and textarea.
 */

import React from 'react';
import type { UseFormRegisterReturn, FieldError } from 'react-hook-form';
import { cn } from '@/lib/utils';

interface InputProps {
  label: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'password' | 'date';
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
}: InputProps) {
  const inputId = `input-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={inputId}
        className="block text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-0.5"
      >
        {label}
        {required && <span className="ml-0.5 text-[#ba1a1a]" aria-hidden="true">*</span>}
      </label>
      <div className="relative">
        {icon && (
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#a39d91]">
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
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={cn(
            'w-full px-4 py-2.5 rounded-xl bg-[#faf9f6] border text-sm font-medium text-[#1a1c1a] placeholder-[#a39d91] transition-all',
            'focus:outline-none focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] focus:bg-white',
            Boolean(icon) && 'pl-11',
            error ? 'border-[#ba1a1a]' : 'border-[#efeeeb]',
            disabled && 'opacity-50 cursor-not-allowed bg-[#f4f3f1]',
            inputClassName,
          )}
          {...registration}
        />
      </div>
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
  name?: string;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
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
  const inputId = `select-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={inputId}
        className="block text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-0.5"
      >
        {label}
        {required && <span className="ml-0.5 text-[#ba1a1a]" aria-hidden="true">*</span>}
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
        className={cn(
          'w-full px-4 py-2.5 rounded-xl bg-[#faf9f6] border text-sm font-medium text-[#1a1c1a] transition-all',
          'focus:outline-none focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] focus:bg-white',
          error ? 'border-[#ba1a1a]' : 'border-[#efeeeb]',
          disabled && 'opacity-50 cursor-not-allowed bg-[#f4f3f1]',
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
  const inputId = `textarea-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={inputId}
        className="block text-[11px] font-bold uppercase tracking-wider text-[#7f7663] ml-0.5"
      >
        {label}
        {required && <span className="ml-0.5 text-[#ba1a1a]" aria-hidden="true">*</span>}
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
        className={cn(
          'w-full px-4 py-2.5 rounded-xl bg-[#faf9f6] border text-sm font-medium text-[#1a1c1a] placeholder-[#a39d91] transition-all resize-none',
          'focus:outline-none focus:ring-2 focus:ring-[#d4af37]/30 focus:border-[#d4af37] focus:bg-white',
          error ? 'border-[#ba1a1a]' : 'border-[#efeeeb]',
          disabled && 'opacity-50 cursor-not-allowed bg-[#f4f3f1]',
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
