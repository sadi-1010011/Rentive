import { useEffect, useState } from 'react';
import { AlertTriangle, Clock } from 'lucide-react';
import { Button, Modal } from '@/components/ui';
import { formatDateTimeLocalInput } from '@/lib/domain/lateFee';
import { formatShopDateTime } from '@/lib/domain/bookingTime';
import type { Booking } from '@/types';

interface HandoverConfirmDialogProps {
  booking: Booking | null;
  onClose: () => void;
  onConfirm: (actualHandoverAtIso: string) => void;
  isPending?: boolean;
}

export function HandoverConfirmDialog({
  booking,
  onClose,
  onConfirm,
  isPending = false,
}: HandoverConfirmDialogProps) {
  const [handoverInput, setHandoverInput] = useState(() => formatDateTimeLocalInput(new Date()));
  const [error, setError] = useState('');

  useEffect(() => {
    if (booking) {
      setHandoverInput(formatDateTimeLocalInput(new Date()));
      setError('');
    }
  }, [booking]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverInput) {
      setError('Please enter the actual handover date and time.');
      return;
    }
    const parsed = new Date(handoverInput);
    if (isNaN(parsed.getTime())) {
      setError('Please enter a valid date and time.');
      return;
    }
    setError('');
    onConfirm(parsed.toISOString());
  };

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      title="Hand Over Early?"
      size="sm"
      showCloseButton={false}
    >
      {booking && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-warning-border bg-warning-tint text-warning flex items-start gap-2.5 rounded-xl border p-3 text-xs">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-0.5">
              <p className="font-bold">
                Scheduled to start on{' '}
                {booking.pickupAt || booking.rawStartDate
                  ? formatShopDateTime(
                      booking.pickupAt || booking.rawStartDate,
                      booking.bookingTimezone,
                    )
                  : booking.startDate}
                .
              </p>
              <p>
                Handing over <strong>{booking.assetName}</strong> to{' '}
                <strong>{booking.customerName}</strong> now will mark the asset as{' '}
                <strong>Rented</strong> immediately and move the booking to Active.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="early-handover-time"
              className="text-ink-muted ml-0.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"
            >
              <Clock className="h-3.5 w-3.5" />
              Actual Handover Time
            </label>
            <input
              id="early-handover-time"
              type="datetime-local"
              value={handoverInput}
              onChange={(e) => {
                setHandoverInput(e.target.value);
                if (error) setError('');
              }}
              className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand focus:bg-surface w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:outline-none"
            />
            {handoverInput && !isNaN(new Date(handoverInput).getTime()) && (
              <p className="text-ink-muted ml-0.5 text-[11px]">
                Selected:{' '}
                <strong className="text-ink">
                  {formatShopDateTime(new Date(handoverInput), booking.bookingTimezone)}
                </strong>
              </p>
            )}
            {error && (
              <p role="alert" className="text-danger text-xs">
                {error}
              </p>
            )}
          </div>

          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={onClose}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="flex-1" loading={isPending}>
              Confirm Handover
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
