import { Archive, CheckCircle, Clock, ShieldAlert, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui';
import { ROUTES } from '@/constants';
import { formatCurrency } from '@/lib/utils';
import type { Asset, AssetStatus } from '@/types';

interface AssetOverviewTabProps {
  asset: Asset;
  effectiveStatus: AssetStatus;
  currencySymbol: string;
  currencyCode?: string;
  isUpdatingStatus: boolean;
  isClearingQuarantine?: boolean;
  onUpdateStatus: (status: 'Available' | 'Maintenance' | 'Archived') => void;
  onClearQuarantine?: () => void;
}

export function AssetOverviewTab({
  asset,
  effectiveStatus,
  currencySymbol,
  isUpdatingStatus,
  isClearingQuarantine = false,
  onUpdateStatus,
  onClearQuarantine,
}: AssetOverviewTabProps) {
  const isQuarantined = effectiveStatus === 'Maintenance' && Boolean(asset.quarantinedAt);
  return (
    <div className="space-y-6">
      <div className="bg-surface border-edge text-ink-secondary space-y-4 rounded-2xl border p-4 text-sm shadow-sm sm:p-6">
        <h3 className="text-ink border-edge border-b pb-2 text-base font-semibold">
          Asset Overview
        </h3>
        <p>
          The {asset.name} represents high-quality standards within the {asset.category} category.
          It is highly demanded across high-end production environments, retaining a continuous{' '}
          {asset.healthScore}% optimal metric index score.
        </p>
        <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 sm:gap-4">
          <div className="bg-surface-muted min-w-0 rounded-lg p-3">
            <span className="text-ink-subtle block text-xs">Replacement Value</span>
            <strong className="text-ink block text-sm break-words tabular-nums">
              {formatCurrency(asset.replacementValue, currencySymbol)}
            </strong>
          </div>
          <div className="bg-surface-muted min-w-0 rounded-lg p-3">
            <span className="text-ink-subtle block text-xs">Primary Category</span>
            <strong className="text-ink block text-sm break-words">{asset.category}</strong>
          </div>
        </div>
      </div>

      <div className="bg-surface border-edge text-ink-secondary space-y-4 rounded-2xl border p-4 text-sm shadow-sm sm:p-6">
        <h3 className="text-ink border-edge border-b pb-2 text-base font-semibold">
          Current Status
        </h3>
        <p className="text-ink-subtle text-xs">Real-time tracking status for this specific unit.</p>

        <div className="space-y-3 pt-2">
          {effectiveStatus === 'Available' && (
            <div className="border-success-border bg-success-tint flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <CheckCircle className="text-success h-7 w-7 shrink-0" />
                <div>
                  <strong className="text-success block text-base md:text-lg">Available</strong>
                  <span className="text-success text-xs">
                    Ready for immediate rental booking.
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onUpdateStatus('Maintenance')}
                disabled={isUpdatingStatus}
                className="w-full sm:w-auto"
              >
                Set Maintenance
              </Button>
            </div>
          )}

          {effectiveStatus === 'Rented' && (
            <div className="border-brand/30 bg-brand-tint flex items-center gap-3.5 rounded-xl border p-4">
              <Clock className="text-brand-text h-7 w-7 shrink-0" />
              <div>
                <strong className="text-brand-text block text-base md:text-lg">Rented</strong>
                <span className="text-brand-text text-xs">
                  Currently in use by a customer.
                </span>
              </div>
            </div>
          )}

          {effectiveStatus === 'Maintenance' && isQuarantined && (
            <div
              role="alert"
              className="border-danger-border bg-danger-tint flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3.5">
                <ShieldAlert className="text-danger mt-0.5 h-7 w-7 shrink-0" />
                <div className="space-y-0.5">
                  <strong className="text-danger block text-base md:text-lg">
                    Quarantined (Damage)
                  </strong>
                  <p className="text-ink-secondary text-xs">
                    Blocked from new bookings until cleared.
                    {asset.quarantineReason ? ` Reason: ${asset.quarantineReason}.` : ''}
                  </p>
                  {asset.quarantineBookingId && (
                    <Link
                      to={`${ROUTES.BOOKINGS}?bookingId=${asset.quarantineBookingId}`}
                      className="text-danger inline-block text-[11px] font-bold underline"
                    >
                      View triggering booking #{asset.quarantineBookingId.slice(0, 8).toUpperCase()}
                    </Link>
                  )}
                </div>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => (onClearQuarantine ? onClearQuarantine() : onUpdateStatus('Available'))}
                loading={isClearingQuarantine}
                disabled={isUpdatingStatus || isClearingQuarantine}
                className="w-full shrink-0 sm:w-auto"
              >
                Clear Quarantine
              </Button>
            </div>
          )}

          {effectiveStatus === 'Maintenance' && !isQuarantined && (
            <div className="border-warning-border bg-warning-tint flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <Wrench className="text-warning h-7 w-7 shrink-0" />
                <div>
                  <strong className="text-warning block text-base md:text-lg">
                    In Maintenance
                  </strong>
                  <span className="text-warning text-xs">
                    Unit is undergoing scheduled service or repairs.
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => onUpdateStatus('Available')}
                disabled={isUpdatingStatus}
                className="w-full sm:w-auto"
              >
                Mark Available
              </Button>
            </div>
          )}

          {effectiveStatus === 'Archived' && (
            <div className="border-neutral-status-border bg-neutral-status-tint flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <Archive className="text-neutral-status h-7 w-7 shrink-0" />
                <div>
                  <strong className="text-ink block text-base md:text-lg">Archived</strong>
                  <span className="text-ink-muted text-xs">
                    Hidden from new bookings. Existing booking and maintenance history is preserved.
                  </span>
                </div>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => onUpdateStatus('Available')}
                disabled={isUpdatingStatus}
                className="w-full sm:w-auto"
              >
                Restore Asset
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
