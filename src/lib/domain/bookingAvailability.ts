import { toLocalDateKey } from '@/lib/utils';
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
 * Returns IDs of assets that have an overlapping non-completed/cancelled/draft booking
 * during [startDate, endDate].
 */
export function getConflictingAssetIds(
  bookings: ReadonlyArray<Booking>,
  startDate: Date | string,
  endDate: Date | string,
  excludeBookingId?: string | null,
): Set<string> {
  const startKey = toLocalDateKey(startDate);
  const endKey = toLocalDateKey(endDate);
  if (!startKey || !endKey || startKey > endKey) return new Set<string>();

  const conflicts = new Set<string>();

  for (const b of bookings) {
    if (excludeBookingId && b.id === excludeBookingId) continue;
    if (NON_BLOCKING_STATUSES.has(b.status)) continue;

    const bStartKey = toLocalDateKey(b.rawStartDate || b.startDate);
    const bEndKey = toLocalDateKey(b.rawEndDate || b.endDate);
    if (!bStartKey || !bEndKey) continue;

    if (bStartKey <= endKey && bEndKey >= startKey) {
      if (b.assetId) conflicts.add(b.assetId);
      b.rentedAssets?.forEach((ra) => {
        if (ra.id) conflicts.add(ra.id);
      });
    }
  }

  return conflicts;
}
