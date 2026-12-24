import { CheckCircle, Clock, Wrench } from 'lucide-react';
import { Button, Modal, StatusBadge } from '@/components/ui';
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
          <div className="rounded-xl border border-[#e2f0e3] bg-[#f8fdf8] p-4 dark:border-green-900/50 dark:bg-green-950/40">
            <h4 className="flex items-center gap-1.5 font-semibold text-[#1a4a20] dark:text-green-300">
              <CheckCircle className="h-4 w-4" /> Currently Available
            </h4>
            <p className="text-success mt-1 text-sm dark:text-green-400">
              {assetName} is ready for immediate rental booking.
            </p>
          </div>
        ) : effectiveStatus === 'Rented' ? (
          <div className="rounded-xl border border-[#f3ead3] bg-[#fffbf2] p-4 dark:border-amber-900/50 dark:bg-amber-950/40">
            <h4 className="flex items-center gap-1.5 font-semibold text-[#5c4007] dark:text-amber-300">
              <Clock className="h-4 w-4" /> Currently Rented
            </h4>
            <p className="text-warning mt-1 text-sm dark:text-amber-400">
              {assetName} is currently out on an active rental.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-[#fbe0e0] bg-[#fff5f5] p-4 dark:border-red-900/50 dark:bg-red-950/40">
            <h4 className="flex items-center gap-1.5 font-semibold text-[#6b1e1e] dark:text-red-300">
              <Wrench className="h-4 w-4" /> Under Maintenance
            </h4>
            <p className="mt-1 text-sm text-[#912f2f] dark:text-red-400">
              {assetName} is temporarily unavailable due to scheduled maintenance.
            </p>
          </div>
        )}

        <div>
          <h4 className="text-ink mb-3 text-sm font-bold">Upcoming Scheduled Bookings</h4>
          <div className="space-y-0">
            {upcomingBookings.length === 0 ? (
              <p className="dark:text-ink-muted py-3 text-sm text-gray-500">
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
                    <span className="text-ink-subtle text-xs">
                      {b.startDate} → {b.endDate}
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
