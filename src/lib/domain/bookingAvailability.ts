import {
  DEFAULT_TURNAROUND_BUFFER_MINUTES,
  formatShopRange,
  resolveShopTimezone,
} from './bookingTime';
import type { Booking } from '@/types';

const NON_BLOCKING_STATUSES = new Set(['Completed', 'Cancelled', 'Draft']);

export interface BookingAssetIssue {
  kind: 'missing' | 'archived';
  assetName?: string;
  message: string;
}

/**
 * Returns a blocking issue when a booking's linked asset(s) are missing/deleted
 * or archived, preventing handover and return.
 */
export function getBookingAssetIssue(booking: Booking): BookingAssetIssue | null {
  const rented = booking.rentedAssets || [];
  if (rented.length === 0) {
    return {
      kind: 'missing',
      message: 'Linked asset was deleted or is missing. Handover and return are blocked.',
    };
  }
  const archived = rented.find((ra) => ra.status === 'Archived');
  if (archived) {
    return {
      kind: 'archived',
      assetName: archived.name,
      message: `Asset "${archived.name}" is archived. Restore it before handover or return.`,
    };
  }
  return null;
}

/**
 * Strict half-open datetime overlap check with optional turnaround buffer.
 * Back-to-back bookings (existingEnd === reqStart) are ALLOWED when buffer === 0.
 */
export function hasDatetimeOverlap(
  existingStart: Date,
  existingEnd: Date,
  reqStart: Date,
  reqEnd: Date,
  turnaroundBufferMinutes: number = DEFAULT_TURNAROUND_BUFFER_MINUTES,
): boolean {
  const bufferMs = Math.max(0, turnaroundBufferMinutes) * 60_000;
  return (
    existingStart.getTime() < reqEnd.getTime() + bufferMs &&
    existingEnd.getTime() + bufferMs > reqStart.getTime()
  );
}

function toBookingRangeMs(input: Date | string): Date {
  if (input instanceof Date) return input;
  const trimmed = input.trim();
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]), 12, 0, 0, 0);
  }
  return new Date(trimmed);
}

/**
 * Returns IDs of assets that have an overlapping non-completed/cancelled/draft booking
 * during [startInput, endInput] using exact datetime overlap.
 */
export function getConflictingAssetIds(
  bookings: ReadonlyArray<Booking>,
  startInput: Date | string,
  endInput: Date | string,
  excludeBookingId?: string | null,
  turnaroundBufferMinutes: number = DEFAULT_TURNAROUND_BUFFER_MINUTES,
): Set<string> {
  const reqStart = toBookingRangeMs(startInput);
  const reqEnd = toBookingRangeMs(endInput);
  if (isNaN(reqStart.getTime()) || isNaN(reqEnd.getTime())) return new Set<string>();

  // Bare date-only checks (like Inventory date range or Dashboard todayKey==todayKey) use full day bounds
  const isDateOnlyReq =
    typeof startInput === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(startInput.trim()) &&
    typeof endInput === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(endInput.trim());

  const effStart = isDateOnlyReq
    ? new Date(reqStart.getFullYear(), reqStart.getMonth(), reqStart.getDate(), 0, 0, 0, 0)
    : reqStart;
  const effEnd = isDateOnlyReq
    ? new Date(reqEnd.getFullYear(), reqEnd.getMonth(), reqEnd.getDate(), 23, 59, 59, 999)
    : reqEnd;

  if (effStart > effEnd) return new Set<string>();

  const conflicts = new Set<string>();

  for (const b of bookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (NON_BLOCKING_STATUSES.has(b.status)) continue;

    const bStart = toBookingRangeMs(b.pickupAt || b.rawStartDate || b.startDate);
    const bEnd = toBookingRangeMs(b.returnAt || b.rawEndDate || b.endDate);
    if (isNaN(bStart.getTime()) || isNaN(bEnd.getTime())) continue;

    const overlaps = isDateOnlyReq
      ? bStart <= effEnd && bEnd >= effStart
      : hasDatetimeOverlap(bStart, bEnd, effStart, effEnd, turnaroundBufferMinutes);

    if (overlaps) {
      if (b.assetId) conflicts.add(b.assetId);
      b.rentedAssets?.forEach((ra) => {
        if (ra.id) conflicts.add(ra.id);
      });
    }
  }

  return conflicts;
}

export interface ConflictSummary {
  assetId: string;
  assetName?: string;
  bookingId: string;
  bookingRef: string;
  customerName: string;
  formattedRange: string;
  message: string;
}

export function getConflictingBookingDetails(
  bookings: ReadonlyArray<Booking>,
  assetIds: ReadonlyArray<string>,
  reqStart: Date | string,
  reqEnd: Date | string,
  excludeBookingId?: string | null,
  turnaroundBufferMinutes: number = DEFAULT_TURNAROUND_BUFFER_MINUTES,
  shopTimezone?: string | null,
): ConflictSummary[] {
  const start = toBookingRangeMs(reqStart);
  const end = toBookingRangeMs(reqEnd);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || assetIds.length === 0) return [];
  const wanted = new Set(assetIds);
  const results: ConflictSummary[] = [];

  for (const b of bookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (NON_BLOCKING_STATUSES.has(b.status)) continue;
    const bStart = toBookingRangeMs(b.pickupAt || b.rawStartDate || b.startDate);
    const bEnd = toBookingRangeMs(b.returnAt || b.rawEndDate || b.endDate);
    if (isNaN(bStart.getTime()) || isNaN(bEnd.getTime())) continue;
    if (!hasDatetimeOverlap(bStart, bEnd, start, end, turnaroundBufferMinutes)) continue;

    const matchedIds = new Set<string>();
    if (b.assetId && wanted.has(b.assetId)) matchedIds.add(b.assetId);
    b.rentedAssets?.forEach((ra) => {
      if (ra.id && wanted.has(ra.id)) matchedIds.add(ra.id);
    });
    for (const assetId of matchedIds) {
      const matchedAssetName =
        b.rentedAssets?.find((ra) => ra.id === assetId)?.name || b.assetName || 'Asset';
      const tz = resolveShopTimezone(b.bookingTimezone || shopTimezone).timezone;
      const bookingRef = `#${b.id.slice(0, 8).toUpperCase()}`;
      const formattedRange = formatShopRange(bStart, bEnd, tz);
      results.push({
        assetId,
        assetName: matchedAssetName,
        bookingId: b.id,
        bookingRef,
        customerName: b.customerName,
        formattedRange,
        message: `"${matchedAssetName}" booked by ${b.customerName} (${bookingRef}) · ${formattedRange}`,
      });
    }
  }
  return results;
}
