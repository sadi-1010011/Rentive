import { ChevronRight } from 'lucide-react';
import { StatusBadge } from '@/components/ui';
import { formatShopRange } from '@/lib/domain';
import type { Booking } from '@/types';

interface AssetHistoryTabProps {
  bookings: Booking[];
  onSelectBooking: (bookingId: string) => void;
}

export function AssetHistoryTab({ bookings, onSelectBooking }: AssetHistoryTabProps) {
  const sortedBookings = [...bookings].sort(
    (a, b) =>
      new Date(b.rawStartDate || b.startDate).getTime() -
      new Date(a.rawStartDate || a.startDate).getTime(),
  );

  return (
    <div className="bg-surface border-edge space-y-4 rounded-2xl border p-5 text-sm shadow-sm md:p-6">
      <h3 className="text-ink border-edge border-b pb-2 font-bold">Rental Cycle History</h3>
      <ul className="divide-edge divide-y">
        {sortedBookings.length === 0 ? (
          <li className="text-ink-muted py-4 text-center text-xs italic">
            No bookings found for this asset.
          </li>
        ) : (
          sortedBookings.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => onSelectBooking(b.id)}
                className="hover:bg-surface-muted/60 -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-3 text-left text-xs transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-ink block truncate font-semibold">{b.customerName}</span>
                  <span className="text-ink-subtle block tabular-nums">
                    {formatShopRange(
                      b.pickupAt || b.rawStartDate || b.startDate,
                      b.returnAt || b.rawEndDate || b.endDate,
                      b.bookingTimezone,
                    )}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <StatusBadge status={b.status} type="booking" />
                  <ChevronRight className="text-ink-muted h-3.5 w-3.5" />
                </div>
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
