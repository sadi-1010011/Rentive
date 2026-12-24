/**
 * Tests for utility functions.
 */

import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  calculateDaysBetween,
  generateId,
  cn,
  pluralize,
  getInitials,
  clamp,
  toLocalDateKey,
  parseLocalDate,
  isBookingFuture,
  isBookingCurrentlyActive,
  isBookingUpcoming,
  calculateSafeGrowth,
  toSafeDateISO,
  getInclusiveRentalDays,
  extractCancellationReason,
  formatRelativeTime,
} from '@/lib/utils';

describe('formatCurrency', () => {
  it('formats positive numbers with default symbol', () => {
    expect(formatCurrency(1250)).toBe('₹1,250');
  });

  it('formats zero', () => {
    expect(formatCurrency(0)).toBe('₹0');
  });

  it('formats with decimals', () => {
    expect(formatCurrency(45.5)).toBe('₹45.5');
  });

  it('formats with custom symbol', () => {
    expect(formatCurrency(100, '€')).toBe('€100');
  });

  it('formats large numbers with Indian grouping', () => {
    expect(formatCurrency(12450)).toBe('₹12,450');
    expect(formatCurrency(1950)).toBe('₹1,950');
    expect(formatCurrency(1999999)).toBe('₹19,99,999');
  });

  it('drops trailing .00 and handles negative values and -0', () => {
    expect(formatCurrency(2500.0)).toBe('₹2,500');
    expect(formatCurrency(-1950)).toBe('-₹1,950');
    expect(formatCurrency(-0)).toBe('₹0');
  });
});

describe('formatDate', () => {
  it('formats ISO date string as "5 Jan 2027" style without ambiguity', () => {
    expect(formatDate('2027-01-05')).toBe('5 Jan 2027');
    expect(formatDate('2024-10-15')).toBe('15 Oct 2024');
  });

  it('formats Date object', () => {
    expect(formatDate(new Date(2027, 0, 5))).toBe('5 Jan 2027');
    expect(formatDate(new Date(2024, 9, 15))).toBe('15 Oct 2024');
  });

  it('formats September as "Sep" consistently', () => {
    expect(formatDate(new Date(2026, 8, 9))).toBe('9 Sep 2026');
  });

  it('returns original string for invalid date', () => {
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });
});

describe('calculateDaysBetween', () => {
  it('calculates days between two dates', () => {
    expect(calculateDaysBetween('2024-10-15', '2024-10-22')).toBe(7);
  });

  it('returns 1 for same day', () => {
    expect(calculateDaysBetween('2024-10-15', '2024-10-15')).toBe(1);
  });

  it('returns 0 for invalid dates', () => {
    expect(calculateDaysBetween('invalid', 'date')).toBe(0);
  });

  it('handles cross-month dates', () => {
    expect(calculateDaysBetween('2024-10-28', '2024-11-05')).toBe(8);
  });
});

describe('generateId', () => {
  it('generates unique IDs', () => {
    const id1 = generateId('TEST');
    const id2 = generateId('TEST');
    expect(id1).not.toBe(id2);
  });

  it('uses prefix when provided', () => {
    const id = generateId('CAM');
    expect(id.startsWith('CAM-')).toBe(true);
  });

  it('generates ID without prefix', () => {
    const id = generateId();
    expect(id).toBeTruthy();
    expect(id.length).toBeGreaterThan(0);
  });
});

describe('cn', () => {
  it('merges class names', () => {
    expect(cn('a', 'b', 'c')).toBe('a b c');
  });

  it('filters falsy values', () => {
    expect(cn('a', false, null, undefined, 'b')).toBe('a b');
  });

  it('returns empty string for no truthy classes', () => {
    expect(cn(false, null, undefined)).toBe('');
  });
});

describe('pluralize', () => {
  it('returns singular for count of 1', () => {
    expect(pluralize(1, 'asset')).toBe('1 asset');
  });

  it('returns plural for count > 1', () => {
    expect(pluralize(5, 'asset')).toBe('5 assets');
  });

  it('uses custom plural', () => {
    expect(pluralize(2, 'category', 'categories')).toBe('2 categories');
  });

  it('returns plural for count of 0', () => {
    expect(pluralize(0, 'asset')).toBe('0 assets');
  });
});

describe('getInitials', () => {
  it('gets initials from full name', () => {
    expect(getInitials('Alex Rivera')).toBe('AR');
  });

  it('gets single initial', () => {
    expect(getInitials('Alex')).toBe('A');
  });

  it('limits to 2 characters', () => {
    expect(getInitials('John Michael Smith')).toBe('JM');
  });
});

describe('clamp', () => {
  it('clamps value to min', () => {
    expect(clamp(-5, 0, 100)).toBe(0);
  });

  it('clamps value to max', () => {
    expect(clamp(150, 0, 100)).toBe(100);
  });

  it('returns value within range', () => {
    expect(clamp(50, 0, 100)).toBe(50);
  });
});

describe('booking date and status helpers', () => {
  const refToday = new Date(2026, 11, 17, 14, 0, 0); // Dec 17, 2026

  it('normalizes local dates to YYYY-MM-DD', () => {
    expect(toLocalDateKey(refToday)).toBe('2026-12-17');
    expect(toLocalDateKey('2026-12-26')).toBe('2026-12-26');
    expect(parseLocalDate('2026-12-26').getDate()).toBe(26);
  });

  it('identifies future bookings vs current active bookings', () => {
    expect(isBookingFuture('2026-12-26', refToday)).toBe(true);
    expect(isBookingFuture('2026-12-17', refToday)).toBe(false);
    expect(isBookingFuture('2026-12-10', refToday)).toBe(false);

    // Same-day timestamp check: earlier than pickup time => true, after pickup time => false
    const morningRef = new Date('2026-12-25T05:00:00.000Z');
    const eveningRef = new Date('2026-12-25T15:00:00.000Z');
    expect(isBookingFuture('2026-12-25T12:00:00.000Z', morningRef)).toBe(true);
    expect(isBookingFuture('2026-12-25T12:00:00.000Z', eveningRef)).toBe(false);

    // Unambiguous Indian datetime display
    expect(formatDateTime(new Date(2026, 11, 25, 17, 30, 0))).toBe('25 Dec 2026, 5:30 PM');
    expect(formatDateTime(new Date(2026, 0, 5, 9, 5, 0))).toBe('5 Jan 2026, 9:05 AM');

    expect(isBookingCurrentlyActive('Active', '2026-12-26', refToday)).toBe(false);
    expect(isBookingCurrentlyActive('Active', '2028-09-01', refToday)).toBe(false);
    expect(isBookingCurrentlyActive('Active', '2026-12-17', refToday)).toBe(true);
    expect(isBookingCurrentlyActive('Out for Delivery', '2026-12-15', refToday)).toBe(true);
    expect(isBookingCurrentlyActive('Ready for Pickup', '2026-12-17', refToday)).toBe(false);

    expect(isBookingUpcoming('Active', '2026-12-26', refToday)).toBe(true);
    expect(isBookingUpcoming('Ready for Pickup', '2026-12-26', refToday)).toBe(true);
    expect(isBookingUpcoming('Upcoming', '2026-12-26', refToday)).toBe(true);
    expect(isBookingUpcoming('Active', '2026-12-17', refToday)).toBe(false);
  });
});

describe('calculateSafeGrowth', () => {
  it('handles zero baselines without inflating to +100%', () => {
    expect(calculateSafeGrowth(0, 0)).toEqual({ growth: '0%', positive: true });
    expect(calculateSafeGrowth(500, 0)).toEqual({ growth: 'New', positive: true });
    expect(calculateSafeGrowth(150, 100)).toEqual({ growth: '+50.0%', positive: true });
    expect(calculateSafeGrowth(75, 100)).toEqual({ growth: '-25.0%', positive: false });
  });
});

describe('toSafeDateISO, getInclusiveRentalDays, and extractCancellationReason', () => {
  it('serializes local date to noon UTC without day shift', () => {
    expect(toSafeDateISO('2026-12-26')).toBe('2026-12-26T12:00:00.000Z');
  });

  it('computes inclusive rental days across month boundaries', () => {
    expect(getInclusiveRentalDays('2026-10-28', '2026-11-02')).toBe(6);
    expect(getInclusiveRentalDays('2026-12-26', '2026-12-26')).toBe(1);
    expect(getInclusiveRentalDays('2026-12-26', '2026-12-27')).toBe(2);
  });

  it('extracts embedded cancellation reason from notes', () => {
    expect(
      extractCancellationReason('Handle with care.\nCancellation Reason: Client rescheduled'),
    ).toEqual({
      cleanNotes: 'Handle with care.',
      reason: 'Client rescheduled',
    });
    expect(extractCancellationReason('Cancellation Reason: Changed mind')).toEqual({
      cleanNotes: '',
      reason: 'Changed mind',
    });
  });

  it('formats compact relative timestamps for notifications', () => {
    const now = new Date(2026, 11, 18, 12, 0, 0);
    expect(formatRelativeTime(new Date(2026, 11, 18, 11, 59, 40), now)).toBe('Just now');
    expect(formatRelativeTime(new Date(2026, 11, 18, 11, 50, 0), now)).toBe('10m ago');
    expect(formatRelativeTime(new Date(2026, 11, 18, 9, 0, 0), now)).toBe('3h ago');
    expect(formatRelativeTime(new Date(2026, 11, 15, 12, 0, 0), now)).toBe('3d ago');
    expect(formatRelativeTime(new Date(2026, 10, 2, 12, 0, 0), now)).toBe('Nov 2');
    expect(formatRelativeTime(new Date(2025, 10, 2, 12, 0, 0), now)).toBe('Nov 2, 2025');
  });
});
