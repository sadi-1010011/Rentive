/**
 * Tests for utility functions.
 */

import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatDate,
  calculateDaysBetween,
  generateId,
  cn,
  pluralize,
  getInitials,
  clamp,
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

  it('formats large numbers with commas', () => {
    expect(formatCurrency(12450)).toBe('₹12,450');
  });
});

describe('formatDate', () => {
  it('formats ISO date string', () => {
    // Note: output depends on locale, but should contain month, day, year
    const result = formatDate('2024-10-15');
    expect(result).toContain('Oct');
    expect(result).toContain('15');
    expect(result).toContain('2024');
  });

  it('formats Date object', () => {
    const result = formatDate(new Date(2024, 9, 15)); // Oct 15, 2024
    expect(result).toContain('Oct');
    expect(result).toContain('15');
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
