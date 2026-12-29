import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Calendar as CalendarIcon, Plus } from 'lucide-react';
import { Button, SearchInput } from '@/components/ui';
import type { ConflictSummary } from '@/lib/domain';
import type { Asset } from '@/types';
import { WizardActionBar } from './WizardActionBar';

export interface GroupedWizardAsset extends Asset {
  quantity: number;
  availableAssets: Asset[];
  maintenanceCount: number;
  conflictCount: number;
  conflictingAssetIds: string[];
}

interface ItemsStepProps {
  assets: Asset[];
  conflictingAssetIds: Set<string>;
  conflictDetailsByAssetId?: Map<string, ConflictSummary[]>;
  selectedAssets: Asset[];
  startDate: string;
  endDate: string;
  pickupDisplay?: string;
  returnDisplay?: string;
  durationLabel?: string;
  durationDays: number;
  currencySymbol: string;
  showMobilePortal: boolean;
  onOpenCalendarPicker: () => void;
  onAddAsset: (asset: Asset) => void;
  onRemoveAssetByName: (name: string) => void;
  onContinue: () => void;
}

export function ItemsStep({
  assets,
  conflictingAssetIds,
  conflictDetailsByAssetId,
  selectedAssets,
  startDate,
  endDate,
  pickupDisplay,
  returnDisplay,
  durationLabel,
  durationDays,
  currencySymbol,
  showMobilePortal,
  onOpenCalendarPicker,
  onAddAsset,
  onRemoveAssetByName,
  onContinue,
}: ItemsStepProps) {
  const [assetSearchQuery, setAssetSearchQuery] = useState('');
  const [wizardCategoryFilter, setWizardCategoryFilter] = useState('All');
  const [showSelectedOnly, setShowSelectedOnly] = useState(false);

  const wizardCategories = useMemo(() => {
    const unique = Array.from(new Set(assets.map((a) => a.category))).sort();
    return ['All', ...unique];
  }, [assets]);

  const groupedWizardAssets = useMemo(() => {
    const map: Record<string, GroupedWizardAsset> = {};
    for (const asset of assets) {
      if (asset.status === 'Archived') continue;
      if (!map[asset.name]) {
        map[asset.name] = {
          ...asset,
          quantity: 0,
          availableAssets: [],
          maintenanceCount: 0,
          conflictCount: 0,
          conflictingAssetIds: [],
        };
      }
      if (asset.status === 'Maintenance') {
        map[asset.name].maintenanceCount += 1;
      } else if (conflictingAssetIds.has(asset.id)) {
        map[asset.name].conflictCount += 1;
        map[asset.name].conflictingAssetIds.push(asset.id);
      } else {
        map[asset.name].quantity += 1;
        map[asset.name].availableAssets.push(asset);
      }
    }
    return Object.values(map);
  }, [assets, conflictingAssetIds]);

  const filteredWizardAssets = useMemo(() => {
    const q = assetSearchQuery.trim().toLowerCase();
    return groupedWizardAssets.filter((group) => {
      const isSelected = selectedAssets.some((a) => a.name === group.name);
      if (showSelectedOnly && !isSelected) return false;
      const matchesCategory =
        showSelectedOnly ||
        wizardCategoryFilter === 'All' ||
        group.category === wizardCategoryFilter;
      const matchesSearch =
        !q || group.name.toLowerCase().includes(q) || group.category.toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [
    groupedWizardAssets,
    selectedAssets,
    showSelectedOnly,
    wizardCategoryFilter,
    assetSearchQuery,
  ]);

  const selectedDailyTotal = selectedAssets.reduce((sum, a) => sum + a.rate, 0);
  const rentSubtotal = selectedDailyTotal * durationDays;

  return (
    <div className="animate-fadeIn space-y-4">
      <button
        type="button"
        onClick={onOpenCalendarPicker}
        className="bg-surface border-edge hover:border-brand flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3 text-left shadow-sm transition-colors md:p-4"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="bg-brand-tint text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl md:h-10 md:w-10">
            <CalendarIcon className="h-4 w-4 md:h-5 md:w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-ink-subtle text-[10px] font-bold tracking-wider uppercase">
                Pickup &amp; Return
              </span>
              <span className="bg-brand-tint text-brand rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums">
                {durationLabel || `${durationDays}d`}
              </span>
            </div>
            <span className="text-ink block truncate text-sm font-bold tabular-nums">
              {pickupDisplay || startDate} &rarr; {returnDisplay || endDate}
            </span>
          </div>
        </div>
        <span className="text-brand shrink-0 text-xs font-bold">Change</span>
      </button>

      <div className="space-y-2.5">
        <SearchInput
          value={assetSearchQuery}
          onSearch={setAssetSearchQuery}
          placeholder="Search equipment or categories..."
        />
        <div className="no-scrollbar -mx-4 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
          <div className="flex w-max items-center gap-1.5">
            {selectedAssets.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSelectedOnly((prev) => !prev)}
                className={`h-8.5 cursor-pointer rounded-full px-3 text-xs font-bold whitespace-nowrap tabular-nums transition-all ${
                  showSelectedOnly
                    ? 'bg-brand text-brand-contrast shadow-xs'
                    : 'bg-brand-tint text-brand border-brand/30 border'
                }`}
              >
                Selected ({selectedAssets.length})
              </button>
            )}
            {wizardCategories.map((cat) => {
              const isActive = !showSelectedOnly && wizardCategoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setShowSelectedOnly(false);
                    setWizardCategoryFilter(cat);
                  }}
                  className={`h-8.5 cursor-pointer rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-brand text-brand-contrast shadow-xs'
                      : 'bg-surface border-edge text-ink-secondary hover:bg-surface-muted border'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filteredWizardAssets.length === 0 ? (
        <div className="bg-surface border-edge-strong rounded-2xl border border-dashed p-6 text-center">
          <p className="text-ink-muted mb-3 text-sm">No equipment matches your current filter.</p>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              setAssetSearchQuery('');
              setWizardCategoryFilter('All');
              setShowSelectedOnly(false);
            }}
          >
            Clear Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {filteredWizardAssets.map((group) => {
            const selectedCount = selectedAssets.filter((a) => a.name === group.name).length;
            const isSelected = selectedCount > 0;
            const isUnavailable = group.quantity === 0;
            const unavailableLabel = group.conflictCount > 0 ? 'Booked · 0 avail' : 'Maint';
            const groupConflicts: ConflictSummary[] = [];
            if (group.conflictCount > 0 && conflictDetailsByAssetId) {
              const seen = new Set<string>();
              for (const cid of group.conflictingAssetIds) {
                for (const c of conflictDetailsByAssetId.get(cid) || []) {
                  const key = `${c.bookingId}-${c.assetId}`;
                  if (seen.has(key)) continue;
                  seen.add(key);
                  groupConflicts.push(c);
                }
              }
            }

            const addOne = () => {
              if (selectedCount >= group.quantity) return;
              const unselected = group.availableAssets.find(
                (a) => !selectedAssets.some((sa) => sa.id === a.id),
              );
              if (unselected) onAddAsset(unselected);
            };

            const removeOne = () => {
              if (selectedCount === 1 && selectedAssets.length === 1) {
                setShowSelectedOnly(false);
              }
              onRemoveAssetByName(group.name);
            };

            return (
              <div
                key={group.id}
                className={`bg-surface relative flex items-center gap-3 overflow-hidden rounded-2xl border p-3 shadow-sm transition-all sm:flex-col sm:items-stretch sm:gap-0 sm:p-0 ${
                  isUnavailable
                    ? 'opacity-60 grayscale'
                    : isSelected
                      ? 'border-brand ring-brand/20 ring-1'
                      : 'border-edge hover:border-edge-strong'
                }`}
              >
                <button
                  type="button"
                  disabled={isUnavailable}
                  aria-label={`Select ${group.name}`}
                  onClick={addOne}
                  className={`absolute inset-0 z-0 rounded-2xl ${
                    isUnavailable ? 'cursor-not-allowed' : 'cursor-pointer'
                  }`}
                />

                <div className="bg-surface-muted pointer-events-none relative z-10 h-20 w-20 shrink-0 overflow-hidden rounded-xl sm:h-36 sm:w-full sm:rounded-none">
                  <img
                    src={group.image}
                    alt={group.name}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>

                <div className="pointer-events-none relative z-10 flex min-w-0 flex-1 flex-col justify-between gap-1 sm:p-3.5">
                  <div className="min-w-0">
                    <span className="text-ink-subtle block truncate text-[10px] font-bold tracking-wider uppercase">
                      {group.category}
                    </span>
                    <h3 className="text-ink truncate text-sm font-bold">{group.name}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5 sm:justify-between">
                    <span className="text-brand text-xs font-extrabold tabular-nums">
                      {currencySymbol}
                      {group.rate.toLocaleString('en-IN')}
                      <span className="text-ink-muted font-medium">/day</span>
                    </span>
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        isUnavailable
                          ? group.conflictCount > 0
                            ? 'text-warning'
                            : 'text-ink-muted'
                          : 'text-success'
                      }`}
                    >
                      {isUnavailable ? unavailableLabel : `${group.quantity} avail`}
                    </span>
                  </div>
                  {groupConflicts.length > 0 && (
                    <div
                      role="status"
                      className="border-warning-border bg-warning-tint text-warning mt-1.5 space-y-1 rounded-lg border px-2 py-1.5 text-[11px] leading-snug"
                    >
                      {groupConflicts.slice(0, 2).map((conflict) => (
                        <div key={`${conflict.bookingId}-${conflict.assetId}`} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          <span className="break-words tabular-nums">
                            <strong className="font-bold">
                              {conflict.assetName || group.name}
                            </strong>{' '}
                            booked by <strong className="font-bold">{conflict.customerName}</strong>{' '}
                            <span className="font-mono text-[10px]">({conflict.bookingRef})</span>
                            {' · '}
                            {conflict.formattedRange}
                          </span>
                        </div>
                      ))}
                      {groupConflicts.length > 2 && (
                        <p className="pl-4 text-[10px] font-semibold">
                          +{groupConflicts.length - 2} more conflicting booking
                          {groupConflicts.length - 2 === 1 ? '' : 's'}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="relative z-20 shrink-0 sm:absolute sm:top-2.5 sm:right-2.5">
                  {isSelected ? (
                    <div className="bg-surface border-brand flex h-10 items-center overflow-hidden rounded-xl border shadow-sm sm:h-9">
                      <button
                        type="button"
                        aria-label={`Remove one ${group.name}`}
                        onClick={removeOne}
                        className="hover:bg-surface-subtle text-brand flex h-full w-9 cursor-pointer items-center justify-center text-base font-bold transition-colors sm:w-8"
                      >
                        -
                      </button>
                      <span className="text-ink min-w-5 text-center text-xs font-bold tabular-nums">
                        {selectedCount}
                      </span>
                      <button
                        type="button"
                        aria-label={`Add one ${group.name}`}
                        onClick={addOne}
                        disabled={selectedCount >= group.quantity}
                        className="hover:bg-surface-subtle text-brand flex h-full w-9 cursor-pointer items-center justify-center text-base font-bold transition-colors disabled:opacity-40 sm:w-8"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isUnavailable}
                      aria-label={`Add ${group.name}`}
                      onClick={addOne}
                      className={`bg-surface/90 flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-xs transition-colors disabled:cursor-not-allowed ${
                        isUnavailable
                          ? 'border-edge text-ink-faint'
                          : 'border-edge-strong text-brand hover:bg-brand-tint'
                      }`}
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <WizardActionBar
        showMobilePortal={showMobilePortal}
        desktopSummary={
          <>
            <p className="text-ink-muted text-xs font-semibold tabular-nums">
              {selectedAssets.length === 0
                ? 'Select at least 1 item to continue'
                : `${selectedAssets.length} Item${selectedAssets.length !== 1 ? 's' : ''} · ${currencySymbol}${selectedDailyTotal.toLocaleString('en-IN')}/day`}
            </p>
            <p className="text-ink text-lg font-bold tabular-nums">
              {currencySymbol}
              {rentSubtotal.toLocaleString('en-IN')}{' '}
              <span className="text-ink-muted text-xs font-medium">est. ({durationDays}d)</span>
            </p>
          </>
        }
        desktopActions={
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={selectedAssets.length === 0}
            onClick={onContinue}
          >
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        }
        mobileSummary={
          <>
            <p className="text-ink-muted text-[11px] font-semibold tabular-nums">
              {selectedAssets.length === 0
                ? 'Select at least 1 item'
                : `${selectedAssets.length} item${selectedAssets.length !== 1 ? 's' : ''} · ${durationDays}d`}
            </p>
            <p className="text-ink truncate text-sm font-bold tabular-nums">
              {currencySymbol}
              {rentSubtotal.toLocaleString('en-IN')}{' '}
              <span className="text-ink-muted text-[10px] font-medium">
                ({currencySymbol}
                {selectedDailyTotal.toLocaleString('en-IN')}/d)
              </span>
            </p>
          </>
        }
        mobileActions={
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={selectedAssets.length === 0}
            onClick={onContinue}
          >
            Continue <ArrowRight className="h-4 w-4" />
          </Button>
        }
      />
    </div>
  );
}
