import { HttpError } from './httpError';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

export function requireUuid(value: unknown, fieldName = 'id'): string {
  if (!isValidUuid(value)) {
    throw new HttpError(400, `Invalid ${fieldName} format`);
  }
  return value;
}

export function requireString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new HttpError(400, `${fieldName} is required`);
  }
  return value.trim();
}

export function optionalString(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (value === null) return undefined;
  return typeof value === 'string' ? value.trim() : String(value);
}

export function optionalNonNegativeNumber(value: unknown, fieldName: string): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new HttpError(400, `${fieldName} must be a non-negative number`);
  }
  return num;
}

export function validateEmail(value: unknown, fieldName = 'email'): string {
  if (typeof value !== 'string' || !EMAIL_REGEX.test(value.trim())) {
    throw new HttpError(400, `Invalid ${fieldName} format`);
  }
  return value.trim();
}

export function validateEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fieldName: string,
): T {
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) {
    throw new HttpError(400, `Invalid ${fieldName}: must be one of ${allowed.join(', ')}`);
  }
  return value as T;
}

export function parseValidDateRange(startStr: string, endStr: string): { start: Date; end: Date } {
  const start = new Date(startStr);
  const end = new Date(endStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
    throw new HttpError(400, 'Invalid date range: start_date must be on or before end_date');
  }
  return { start, end };
}

export function getEndOfToday(): Date {
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  return todayEnd;
}
