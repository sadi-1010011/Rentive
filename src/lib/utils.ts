/**
 * Pure utility functions used across the application.
 */

import { CURRENCY_SYMBOL } from '@/constants';

/**
 * Merges class names, filtering out falsy values.
 */
export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  EUR: '€',
  GBP: '£',
  USD: '$',
};

/**
 * Get currency symbol for a currency code (defaults to CURRENCY_SYMBOL).
 */
export function getCurrencySymbol(currency?: string): string {
  return CURRENCY_SYMBOLS[currency || 'INR'] || CURRENCY_SYMBOL;
}

/**
 * Format a number as currency.
 */
export function formatCurrency(amount: number, symbol = '₹'): string {
  return `${symbol}${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

/**
 * Format a Date or ISO string to a human-readable date.
 * e.g. "Oct 15, 2024"
 */
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Format a Date to ISO date string (YYYY-MM-DD).
 */
export function toISODateString(date: Date): string {
  return date.toISOString().split('T')[0];
}

/**
 * Calculate the number of days between two date strings.
 */
export function calculateDaysBetween(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Generate a unique ID with an optional prefix.
 * e.g. generateId('CAM') => "CAM-7829"
 */
export function generateId(prefix: string = ''): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const ts = Date.now().toString(36).slice(-4);
  return prefix ? `${prefix}-${num}${ts}` : `${num}${ts}`;
}

/**
 * Debounce a function call.
 */
export function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Simple pluralization helper.
 */
export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? `${count} ${singular}` : `${count} ${plural || singular + 's'}`;
}

/**
 * Get initials from a name string.
 * e.g. "Alex Rivera" => "AR"
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Clamp a value between min and max.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
