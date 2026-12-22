import { isBookingCurrentlyActive } from '@/lib/utils';
import type { Asset, Booking } from '@/types';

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
