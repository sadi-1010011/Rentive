import { toLocalDateKey } from '@/lib/utils';
import type { Booking } from '@/types';

const NON_BLOCKING_STATUSES = new Set(['Completed', 'Cancelled', 'Draft']);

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
