import { Button, Modal, Textarea } from '@/components/ui';

interface CancelBookingDialogProps {
  isOpen: boolean;
  onClose: () => void;
  cancelReason: string;
  onCancelReasonChange: (reason: string) => void;
  onConfirm: () => void;
  isPending?: boolean;
}

export function CancelBookingDialog({
  isOpen,
  onClose,
  cancelReason,
  onCancelReasonChange,
  onConfirm,
  isPending = false,
}: CancelBookingDialogProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cancel Booking"
      size="sm"
      showCloseButton={false}
    >
      <div className="space-y-5">
        <p className="text-ink-subtle text-sm">
          Are you sure you want to cancel this booking? This action cannot be undone.
        </p>

        <Textarea
          label="Reason for cancellation"
          required
          rows={4}
          value={cancelReason}
          onChange={(e) => onCancelReasonChange(e.target.value)}
          placeholder="E.g., Customer changed their mind..."
        />

        <div className="space-y-2">
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={onClose} disabled={isPending}>
              Go Back
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              onClick={onConfirm}
              disabled={!cancelReason.trim() || isPending}
              aria-describedby={!cancelReason.trim() ? 'cancel-reason-hint' : undefined}
              loading={isPending}
            >
              {isPending ? 'Cancelling...' : 'Confirm'}
            </Button>
          </div>
          {!cancelReason.trim() && (
            <p id="cancel-reason-hint" className="text-ink-muted text-center text-[11px]">
              Enter a cancellation reason to confirm.
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
