import { CheckCircle, Clock, Wrench } from 'lucide-react';
import { Button, Modal, StatusBadge } from '@/components/ui';
import { formatShopRange } from '@/lib/domain';
import type { AssetStatus, Booking } from '@/types';

interface AvailabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetName: string;
  effectiveStatus: AssetStatus;
  assetBookings: Booking[];
}

export function AvailabilityModal({
  isOpen,
  onClose,
  assetName,
  effectiveStatus,
  assetBookings,
}: AvailabilityModalProps) {
  const upcomingBookings = assetBookings
    .filter((b) => !['Completed', 'Cancelled'].includes(b.status))
    .sort(
      (a, b) =>
        new Date(a.rawEndDate || a.endDate).getTime() -
        new Date(b.rawEndDate || b.endDate).getTime(),
    )
    .slice(0, 5);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Availability Schedule"
      size="md"
      footer={
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-6">
        {effectiveStatus === 'Available' ? (
          <div className="border-success-border bg-success-tint rounded-xl border p-4">
            <h4 className="text-success flex items-center gap-1.5 font-semibold">
              <CheckCircle className="h-4 w-4" /> Currently Available
            </h4>
            <p className="text-success mt-1 text-sm">
              {assetName} is ready for immediate rental booking.
            </p>
          </div>
        ) : effectiveStatus === 'Rented' ? (
          <div className="border-brand/30 bg-brand-tint rounded-xl border p-4">
            <h4 className="text-brand-text flex items-center gap-1.5 font-semibold">
              <Clock className="h-4 w-4" /> Currently Rented
            </h4>
            <p className="text-brand-text mt-1 text-sm">
              {assetName} is currently out on an active rental.
            </p>
          </div>
        ) : (
          <div className="border-warning-border bg-warning-tint rounded-xl border p-4">
            <h4 className="text-warning flex items-center gap-1.5 font-semibold">
              <Wrench className="h-4 w-4" /> Under Maintenance
            </h4>
            <p className="text-warning mt-1 text-sm">
              {assetName} is temporarily unavailable due to scheduled maintenance.
            </p>
          </div>
        )}

        <div>
          <h4 className="text-ink mb-3 text-sm font-bold">Upcoming Scheduled Bookings</h4>
          <div className="space-y-0">
            {upcomingBookings.length === 0 ? (
              <p className="text-ink-muted py-3 text-sm">
                No upcoming bookings scheduled for this asset.
              </p>
            ) : (
              upcomingBookings.map((b) => (
                <div
                  key={b.id}
                  className="border-edge flex items-center justify-between gap-3 border-b py-3 text-sm last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-ink block truncate font-semibold">{b.customerName}</span>
                    <span className="text-ink-subtle text-xs tabular-nums">
                      {formatShopRange(
                        b.pickupAt || b.rawStartDate || b.startDate,
                        b.returnAt || b.rawEndDate || b.endDate,
                        b.bookingTimezone,
                      )}
                    </span>
                  </div>
                  <div className="shrink-0">
                    <StatusBadge status={b.status} type="booking" />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
