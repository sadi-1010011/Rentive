import { isBookingCurrentlyActive, isBookingUpcoming } from '@/lib/utils';
import type { Booking } from '@/types';

export type BookingsTab = 'All' | 'Upcoming' | 'Active' | 'Completed' | 'Drafts';

/**
 * Filters bookings by search query and active tab.
 * When a search query is non-empty, search ALWAYS spans ALL bookings across
 * every status/tab (Upcoming, Active, Completed, Cancelled, Drafts) so users
 * never hit false "No bookings found" while searching from another tab.
 */
export function filterBookingsByQueryAndTab(
  bookings: ReadonlyArray<Booking>,
  searchQuery: string,
  activeTab: BookingsTab,
): Booking[] {
  const query = searchQuery.trim().toLowerCase();

  return bookings.filter((b) => {
    if (query) {
      const matches =
        b.id.toLowerCase().includes(query) ||
        b.customerName.toLowerCase().includes(query) ||
        b.customerEmail.toLowerCase().includes(query) ||
        b.assetName.toLowerCase().includes(query) ||
        b.status.toLowerCase().includes(query) ||
        Boolean(
          b.rentedAssets?.some(
            (asset) =>
              asset.name.toLowerCase().includes(query) ||
              Boolean(asset.sku && asset.sku.toLowerCase().includes(query)),
          ),
        );
      return matches;
    }

    if (activeTab === 'All') return true;
    if (activeTab === 'Upcoming') {
      return isBookingUpcoming(b.status, b.rawStartDate, undefined, b.actualHandoverAt);
    }
    if (activeTab === 'Active') {
      return isBookingCurrentlyActive(b.status, b.rawStartDate, undefined, b.actualHandoverAt);
    }
    if (activeTab === 'Drafts') return b.status === 'Draft';
    return b.status === 'Completed' || b.status === 'Cancelled';
  });
}
