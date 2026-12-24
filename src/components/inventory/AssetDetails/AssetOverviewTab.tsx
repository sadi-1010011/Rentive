import { Archive, CheckCircle, Clock, Wrench } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatCurrency } from '@/lib/utils';
import type { Asset, AssetStatus } from '@/types';

interface AssetOverviewTabProps {
  asset: Asset;
  effectiveStatus: AssetStatus;
  currencySymbol: string;
  currencyCode: string;
  isUpdatingStatus: boolean;
  onUpdateStatus: (status: 'Available' | 'Maintenance' | 'Archived') => void;
}

export function AssetOverviewTab({
  asset,
  effectiveStatus,
  currencySymbol,
  currencyCode,
  isUpdatingStatus,
  onUpdateStatus,
}: AssetOverviewTabProps) {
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
              {formatCurrency(asset.replacementValue, currencySymbol)} {currencyCode}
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
            <div className="flex flex-col gap-3 rounded-xl border border-[#e2f0e3] bg-[#f8fdf8] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-green-900/50 dark:bg-green-950/40">
              <div className="flex items-center gap-3.5">
                <CheckCircle className="text-success h-7 w-7 shrink-0 dark:text-green-400" />
                <div>
                  <strong className="block text-base text-[#1a4a20] md:text-lg dark:text-green-300">
                    Available
                  </strong>
                  <span className="text-success text-xs dark:text-green-400">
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
            <div className="flex items-center gap-3.5 rounded-xl border border-[#f3ead3] bg-[#fffbf2] p-4 dark:border-amber-900/50 dark:bg-amber-950/40">
              <Clock className="text-warning h-7 w-7 shrink-0 dark:text-amber-400" />
              <div>
                <strong className="block text-base text-[#5c4007] md:text-lg dark:text-amber-300">
                  Rented
                </strong>
                <span className="text-warning text-xs dark:text-amber-400">
                  Currently in use by a customer.
                </span>
              </div>
            </div>
          )}

          {effectiveStatus === 'Maintenance' && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#fbe0e0] bg-[#fff5f5] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-red-900/50 dark:bg-red-950/40">
              <div className="flex items-center gap-3.5">
                <Wrench className="h-7 w-7 shrink-0 text-[#912f2f] dark:text-red-400" />
                <div>
                  <strong className="block text-base text-[#6b1e1e] md:text-lg dark:text-red-300">
                    In Maintenance
                  </strong>
                  <span className="text-xs text-[#912f2f] dark:text-red-400">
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
            <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-stone-700 dark:bg-stone-800/60">
              <div className="flex items-center gap-3.5">
                <Archive className="h-7 w-7 shrink-0 text-gray-500 dark:text-stone-400" />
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
