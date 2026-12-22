import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Archive, ExternalLink, Loader2, Trash2, Wrench } from 'lucide-react';
import { assetsApi } from '@/api';
import { Button, Modal, StatusBadge } from '@/components/ui';
import { ROUTES } from '@/constants';
import { formatDate } from '@/lib/utils';
import type { Asset } from '@/types';
import {
  getAssetDeleteBlockedError,
  type AssetBlockingBooking,
  type AssetBlockingMaintenance,
} from '@/types/api';

interface AssetDeleteDialogProps {
  asset: Asset | null;
  onClose: () => void;
  onConfirmDelete: (
    asset: Asset,
    onBlocked: (payload: {
      message: string;
      canArchive: boolean;
      blockingBookings: AssetBlockingBooking[];
      blockingMaintenance: AssetBlockingMaintenance[];
    }) => void,
  ) => void;
  onArchive: (asset: Asset) => void;
  isDeleting: boolean;
  isArchiving: boolean;
}

interface BlockedState {
  message: string;
  canArchive: boolean;
  blockingBookings: AssetBlockingBooking[];
  blockingMaintenance: AssetBlockingMaintenance[];
}

export function AssetDeleteDialog({
  asset,
  onClose,
  onConfirmDelete,
  onArchive,
  isDeleting,
  isArchiving,
}: AssetDeleteDialogProps) {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);
  const [blocked, setBlocked] = useState<BlockedState | null>(null);

  useEffect(() => {
    if (!asset) {
      setBlocked(null);
      setChecking(false);
      return;
    }

    let cancelled = false;
    setBlocked(null);
    setChecking(true);

    assetsApi
      .checkDeletion(asset.id)
      .then((res) => {
        if (cancelled) return;
        if (!res.canDelete) {
          setBlocked({
            message:
              res.message ||
              `Cannot delete "${asset.name}" because it is linked to active records. Archive it instead.`,
            canArchive: res.canArchive,
            blockingBookings: res.blockingBookings,
            blockingMaintenance: res.blockingMaintenance,
          });
        }
      })
      .catch(() => {
        // Fall back silently; DELETE endpoint still enforces the guard server-side.
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [asset]);

  const handleDeleteClick = () => {
    if (!asset) return;
    onConfirmDelete(asset, (payload) => {
      setBlocked(payload);
    });
  };

  const isBusy = isDeleting || isArchiving;
  const isBlocked = Boolean(blocked);

  return (
    <Modal
      isOpen={Boolean(asset)}
      onClose={isBusy ? () => {} : onClose}
      title={isBlocked ? 'Cannot Delete Asset' : 'Delete Asset'}
      subtitle={asset ? `${asset.name} · ${asset.sku}` : undefined}
      size="md"
      footer={
        isBlocked && blocked ? (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={isBusy}>
              {blocked.canArchive ? 'Cancel' : 'Close'}
            </Button>
            {blocked.canArchive && asset && (
              <Button
                variant="primary"
                loading={isArchiving}
                icon={<Archive className="h-4 w-4" />}
                onClick={() => onArchive(asset)}
              >
                Archive Instead
              </Button>
            )}
          </div>
        ) : (
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={isBusy}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={isDeleting}
              disabled={checking || isBusy}
              icon={<Trash2 className="h-4 w-4" />}
              onClick={handleDeleteClick}
            >
              Delete Asset
            </Button>
          </div>
        )
      }
    >
      {checking ? (
        <div className="text-ink-muted flex items-center justify-center gap-2.5 py-6 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking linked bookings and maintenance tickets...
        </div>
      ) : isBlocked && blocked ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <p className="leading-relaxed">{blocked.message}</p>
          </div>

          {blocked.blockingBookings.length > 0 && (
            <div className="space-y-2">
              <p className="text-ink-subtle text-[11px] font-bold tracking-wider uppercase">
                Blocking Bookings ({blocked.blockingBookings.length})
              </p>
              <div className="divide-edge border-edge max-h-48 divide-y overflow-y-auto rounded-xl border">
                {blocked.blockingBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-surface flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-ink font-mono font-bold">{b.reference}</span>
                        <span className="text-ink-secondary truncate font-medium">
                          {b.customerName}
                        </span>
                      </div>
                      <p className="text-ink-muted text-[11px]">
                        {formatDate(b.startDate)} – {formatDate(b.endDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusBadge status={b.status} type="booking" />
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          navigate(`${ROUTES.BOOKINGS}?bookingId=${b.id}`);
                        }}
                        className="text-brand hover:bg-brand-tint flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors"
                        title={`Open booking ${b.reference}`}
                        aria-label={`Open booking ${b.reference}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {blocked.blockingMaintenance.length > 0 && (
            <div className="space-y-2">
              <p className="text-ink-subtle text-[11px] font-bold tracking-wider uppercase">
                Open Maintenance Tickets ({blocked.blockingMaintenance.length})
              </p>
              <div className="divide-edge border-edge max-h-40 divide-y overflow-y-auto rounded-xl border">
                {blocked.blockingMaintenance.map((m) => (
                  <div
                    key={m.id}
                    className="bg-surface flex items-center justify-between gap-2 px-3 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Wrench className="text-warning h-3.5 w-3.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-ink truncate font-semibold">{m.description}</p>
                        <p className="text-ink-muted text-[11px]">{formatDate(m.date)}</p>
                      </div>
                    </div>
                    <span className="text-warning shrink-0 text-[11px] font-bold">{m.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-ink-muted text-xs">
            {blocked.canArchive
              ? 'Archiving hides this asset from new bookings while preserving all booking history, invoices, and maintenance records.'
              : 'This asset is already archived. Cancel or complete the referenced records above before deleting it permanently.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3 text-sm">
          <p className="text-ink-secondary leading-relaxed">
            Are you sure you want to permanently delete{' '}
            <strong className="text-ink">{asset?.name}</strong>? This action cannot be undone.
          </p>
          <p className="text-ink-muted text-xs">
            No non-cancelled bookings or open maintenance tickets reference this asset.
          </p>
        </div>
      )}
    </Modal>
  );
}

export { getAssetDeleteBlockedError };
