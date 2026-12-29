import { useState } from 'react';
import { Camera, ChevronRight } from 'lucide-react';
import { ConditionLightbox } from '@/components/condition';
import { StatusBadge } from '@/components/ui';
import { useAssetConditionHistoryQuery } from '@/hooks/queries';
import { formatShopRange } from '@/lib/domain';
import type { Booking } from '@/types';
import type { ApiConditionPhoto } from '@/types/api';

interface AssetHistoryTabProps {
  assetId?: string;
  bookings: Booking[];
  onSelectBooking: (bookingId: string) => void;
}

export function AssetHistoryTab({ assetId, bookings, onSelectBooking }: AssetHistoryTabProps) {
  const [previewPhoto, setPreviewPhoto] = useState<ApiConditionPhoto | null>(null);
  const conditionQuery = useAssetConditionHistoryQuery(assetId, Boolean(assetId));

  const sortedBookings = [...bookings].sort(
    (a, b) =>
      new Date(b.rawStartDate || b.startDate).getTime() -
      new Date(a.rawStartDate || a.startDate).getTime(),
  );

  const eventsByBooking = new Map<string, typeof conditionQuery.data extends undefined ? never : NonNullable<typeof conditionQuery.data>['events']>();
  for (const ev of conditionQuery.data?.events || []) {
    const arr = eventsByBooking.get(ev.booking_id) || [];
    arr.push(ev);
    eventsByBooking.set(ev.booking_id, arr);
  }

  const photosByBooking = new Map<string, ApiConditionPhoto[]>();
  for (const photo of conditionQuery.data?.photos || []) {
    const arr = photosByBooking.get(photo.booking_id) || [];
    arr.push(photo);
    photosByBooking.set(photo.booking_id, arr);
  }

  return (
    <div className="bg-surface border-edge space-y-4 rounded-2xl border p-5 text-sm shadow-sm md:p-6">
      <h3 className="text-ink border-edge border-b pb-2 font-bold">Rental Cycle History</h3>
      <ul className="divide-edge divide-y">
        {sortedBookings.length === 0 ? (
          <li className="text-ink-muted py-4 text-center text-xs italic">
            No bookings found for this asset.
          </li>
        ) : (
          sortedBookings.map((b) => {
            const evs = eventsByBooking.get(b.id) || [];
            const photos = photosByBooking.get(b.id) || [];
            const hasDamage = evs.some((e) => e.has_damage);
            const hasMissing = evs.some((e) => e.has_missing);

            return (
              <li key={b.id} className="space-y-2 py-3">
                <button
                  type="button"
                  onClick={() => onSelectBooking(b.id)}
                  className="hover:bg-surface-muted/60 -mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-1.5 text-left text-xs transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-ink truncate font-semibold">{b.customerName}</span>
                      {hasDamage && (
                        <span className="bg-danger-tint text-danger border-danger-border rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase">
                          Damage
                        </span>
                      )}
                      {hasMissing && !hasDamage && (
                        <span className="bg-warning-tint text-warning border-warning-border rounded-full border px-1.5 py-0.5 text-[9px] font-bold uppercase">
                          Missing
                        </span>
                      )}
                    </div>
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

                {(photos.length > 0 || evs.length > 0) && (
                  <div className="flex flex-wrap items-center gap-2 pl-0.5">
                    {photos.slice(0, 6).map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => setPreviewPhoto(photo)}
                        className="border-edge bg-surface-muted relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border"
                        title={`${photo.event_type} photo`}
                      >
                        {photo.signed_url ? (
                          <img
                            src={photo.signed_url}
                            alt={photo.caption || `${photo.event_type} photo`}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Camera className="text-ink-muted m-auto h-3.5 w-3.5" />
                        )}
                      </button>
                    ))}
                    <span className="text-ink-muted text-[10.5px]">
                      {evs.some((e) => e.event_type === 'handover') ? 'Handover ✓' : ''}{' '}
                      {evs.some((e) => e.event_type === 'return') ? 'Return ✓' : ''}
                    </span>
                  </div>
                )}
              </li>
            );
          })
        )}
      </ul>

      <ConditionLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </div>
  );
}
