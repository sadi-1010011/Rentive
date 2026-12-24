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

const CURRENCY_LOCALES: Record<string, string> = {
  INR: 'en-IN',
  EUR: 'en-IE',
  GBP: 'en-GB',
  USD: 'en-US',
};

/**
 * Get currency symbol for a currency code (defaults to CURRENCY_SYMBOL).
 */
export function getCurrencySymbol(currency?: string): string {
  return CURRENCY_SYMBOLS[currency || 'INR'] || CURRENCY_SYMBOL;
}

/**
 * Get number formatting locale for a currency code (defaults to en-IN).
 */
export function getCurrencyLocale(currency?: string): string {
  return CURRENCY_LOCALES[currency || 'INR'] || 'en-IN';
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

/**
 * Format a number as currency using Indian grouping (e.g. "₹1,950").
 * Drops ".00" for whole amounts and preserves up to 2 decimal places otherwise.
 */
export function formatCurrency(amount: number, symbol = '₹'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const rounded = Math.round(safe * 100) / 100;
  const isNegative = rounded < 0;
  const formatted = Math.abs(rounded).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${isNegative ? '-' : ''}${symbol}${formatted}`;
}

/**
 * Format a Date or ISO string to an unambiguous human-readable date.
 * e.g. "5 Jan 2027"
 */
export function formatDate(date: Date | string): string {
  const d = parseLocalDate(date);
  if (isNaN(d.getTime())) return String(date);
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format a Date or ISO timestamp to an unambiguous Indian date & time string.
 * e.g. "25 Dec 2026, 5:30 PM"
 */
export function formatDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  const hours24 = d.getHours();
  const meridiem = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}, ${hours12}:${minutes} ${meridiem}`;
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

/**
 * Parse a date input (including bare YYYY-MM-DD strings) into a local Date.
 */
export function parseLocalDate(date: Date | string): Date {
  if (date instanceof Date) return date;
  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  if (isoDateOnly) {
    const [, y, m, d] = isoDateOnly;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }
  return new Date(date);
}

/**
 * Normalize a Date or date string to a local YYYY-MM-DD key for calendar-day comparisons.
 */
export function toLocalDateKey(date: Date | string = new Date()): string {
  const d = parseLocalDate(date);
  if (isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * True when a booking's start date is strictly after the reference calendar day.
 */
export function isBookingFuture(rawStartDate?: string, referenceDate: Date = new Date()): boolean {
  if (!rawStartDate) return false;
  const startKey = toLocalDateKey(rawStartDate);
  const todayKey = toLocalDateKey(referenceDate);
  if (!startKey || !todayKey) return false;
  if (startKey > todayKey) return true;
  if (startKey < todayKey) return false;
  // Same calendar day: treat as early handover when scheduled pickup time has not arrived yet.
  const startMs = Date.parse(rawStartDate);
  return Number.isFinite(startMs) && startMs > referenceDate.getTime();
}

/**
 * True when a booking should appear in the Active tab (handed over early or started on or before today).
 */
export function isBookingCurrentlyActive(
  status: string,
  rawStartDate?: string,
  referenceDate: Date = new Date(),
  actualHandoverAt?: string | null,
): boolean {
  if (status !== 'Active' && status !== 'Out for Delivery') return false;
  if (actualHandoverAt) return true;
  return !isBookingFuture(rawStartDate, referenceDate);
}

/**
 * True when a booking should appear in the Upcoming tab (awaiting handover or future-scheduled without handover).
 */
export function isBookingUpcoming(
  status: string,
  rawStartDate?: string,
  referenceDate: Date = new Date(),
  actualHandoverAt?: string | null,
): boolean {
  if (status === 'Ready for Pickup' || status === 'Overdue Payment' || status === 'Upcoming') {
    return true;
  }
  if (
    (status === 'Active' || status === 'Out for Delivery') &&
    !actualHandoverAt &&
    isBookingFuture(rawStartDate, referenceDate)
  ) {
    return true;
  }
  return false;
}

/**
 * Compute percentage growth safely when the baseline is zero.
 */
export function calculateSafeGrowth(
  curr: number,
  prev: number,
): { growth: string; positive: boolean } {
  if (prev === 0) {
    if (curr === 0) return { growth: '0%', positive: true };
    return { growth: 'New', positive: true };
  }
  const pct = ((curr - prev) / prev) * 100;
  return {
    growth: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
    positive: pct >= 0,
  };
}

/**
 * Serialize a local calendar date to noon UTC ISO so it keeps the same calendar day across timezones.
 */
export function toSafeDateISO(date: Date | string): string {
  const key = toLocalDateKey(date);
  if (!key) return new Date().toISOString();
  return `${key}T12:00:00.000Z`;
}

/**
 * Compute inclusive calendar days between two dates (minimum 1 day).
 */
export function getInclusiveRentalDays(startDate: Date | string, endDate: Date | string): number {
  const startKey = toLocalDateKey(startDate);
  const endKey = toLocalDateKey(endDate);
  if (!startKey || !endKey) return 1;
  const s = parseLocalDate(startKey);
  const e = parseLocalDate(endKey);
  const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diffDays);
}

/**
 * Extract an embedded cancellation reason line from booking notes.
 */
export function extractCancellationReason(notes?: string | null): {
  cleanNotes: string;
  reason?: string;
} {
  if (!notes) return { cleanNotes: '' };
  const match = notes.match(/(?:^|\n)Cancellation Reason:\s*(.+)$/i);
  if (!match) return { cleanNotes: notes };
  const reason = match[1].trim();
  const cleanNotes = notes.replace(/(?:^|\n)Cancellation Reason:\s*.+$/i, '').trim();
  return { cleanNotes, reason };
}

/**
 * Format an ISO timestamp or Date as a compact relative label for mobile feeds.
 */
export function formatRelativeTime(
  dateInput: Date | string,
  referenceDate: Date = new Date(),
): string {
  const date = parseLocalDate(dateInput);
  if (isNaN(date.getTime())) return String(dateInput);

  const diffSec = Math.floor((referenceDate.getTime() - date.getTime()) / 1000);
  if (diffSec < 60 && diffSec >= 0) return 'Just now';
  if (diffSec < 3600 && diffSec >= 0) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400 && diffSec >= 0) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800 && diffSec >= 0) return `${Math.floor(diffSec / 86400)}d ago`;

  const sameYear = date.getFullYear() === referenceDate.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}
