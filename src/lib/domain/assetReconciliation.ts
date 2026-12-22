import { isBookingCurrentlyActive, toLocalDateKey } from '@/lib/utils';
import type { Asset, Booking } from '@/types';
import { getConflictingAssetIds } from './bookingAvailability';

/**
 * Reconciles asset statuses against live active bookings (preserving Maintenance status).
 */
export function reconcileEffectiveAssets(
  assets: ReadonlyArray<Asset>,
  bookings: ReadonlyArray<Booking>,
  referenceDate: Date = new Date(),
): Asset[] {
  const activeRentedAssetIds = new Set<string>();

  for (const booking of bookings) {
    if (
      !isBookingCurrentlyActive(
        booking.status,
        booking.rawStartDate,
        referenceDate,
        booking.actualHandoverAt,
      )
    ) {
      continue;
    }
    if (booking.assetId) activeRentedAssetIds.add(booking.assetId);
    booking.rentedAssets?.forEach((ra) => {
      if (ra.id) activeRentedAssetIds.add(ra.id);
    });
  }

  return assets.map((asset) => {
    if (asset.status === 'Maintenance' || asset.status === 'Archived') return asset;
    if (activeRentedAssetIds.has(asset.id)) {
      return { ...asset, status: 'Rented' as const };
    }
    return asset;
  });
}

export interface DashboardFleetAvailability {
  totalAssetsCount: number;
  availableCount: number;
  rentedCount: number;
  reservedTodayCount: number;
  bookedTodayCount: number;
  maintenanceCount: number;
  availablePct: number;
  bookedPct: number;
  maintenancePct: number;
}

/**
 * Computes dashboard fleet availability excluding archived assets.
 * Counts assets with a non-Draft/Completed/Cancelled booking overlapping today
 * (including `Ready for Pickup` / `Upcoming` / `Overdue Payment` not yet handed over)
 * as booked today rather than available.
 */
export function computeDashboardFleetAvailability(
  assets: ReadonlyArray<Asset>,
  bookings: ReadonlyArray<Booking>,
  referenceDate: Date = new Date(),
): DashboardFleetAvailability {
  const effectiveAssets = reconcileEffectiveAssets(assets, bookings, referenceDate).filter(
    (a) => a.status !== 'Archived',
  );
  const todayKey = toLocalDateKey(referenceDate);
  const reservedTodayIds = getConflictingAssetIds(bookings, todayKey, todayKey);

  let availableCount = 0;
  let rentedCount = 0;
  let reservedTodayCount = 0;
  let maintenanceCount = 0;

  for (const asset of effectiveAssets) {
    if (asset.status === 'Maintenance') {
      maintenanceCount++;
    } else if (asset.status === 'Rented') {
      rentedCount++;
    } else if (reservedTodayIds.has(asset.id)) {
      reservedTodayCount++;
    } else {
      availableCount++;
    }
  }

  const totalAssetsCount = effectiveAssets.length;
  const bookedTodayCount = rentedCount + reservedTodayCount;
  const denom = totalAssetsCount || 1;

  return {
    totalAssetsCount,
    availableCount,
    rentedCount,
    reservedTodayCount,
    bookedTodayCount,
    maintenanceCount,
    availablePct: totalAssetsCount > 0 ? Math.round((availableCount / denom) * 100) : 0,
    bookedPct: totalAssetsCount > 0 ? Math.round((bookedTodayCount / denom) * 100) : 0,
    maintenancePct: totalAssetsCount > 0 ? Math.round((maintenanceCount / denom) * 100) : 0,
  };
}
