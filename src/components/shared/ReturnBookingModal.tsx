import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Receipt,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { bookingsApi } from '@/api';
import { getBookingLedger } from '@/api/mappers';
import {
  ConditionChecklistEditor,
  ConditionPhotoPicker,
  ConditionSideBySideView,
} from '@/components/condition';
import { Button, Modal } from '@/components/ui';
import { formatShopDateTime } from '@/lib/domain/bookingTime';
import {
  initChecklistSnapshot,
  resolveChecklistTemplate,
  summarizeChecklistFlags,
  type ChecklistSnapshotItem,
} from '@/lib/domain/conditionChecklists';
import {
  calculateLateFee,
  formatDateTimeLocalInput,
  getBookingDailyRateSum,
  getScheduledReturnAt,
} from '@/lib/domain/lateFee';
import { isDemoSessionActive } from '@/lib/demoSession';
import { toast } from '@/hooks/useToast';
import type { Booking, Category } from '@/types';
import type {
  ApiConditionEvent,
  ApiConditionPhoto,
  ReturnBookingPayload,
  ReturnConditionEntryPayload,
} from '@/types/api';

interface ReturnBookingModalProps {
  booking: Booking | null;
  currencySymbol: string;
  onClose: () => void;
  onConfirm: (payload: ReturnBookingPayload) => void;
  isPending?: boolean;
  categories?: Category[];
  assetCategoriesById?: Record<string, { name?: string; categoryId?: string | null }>;
}

interface ReturnAssetDraft {
  checklist: ChecklistSnapshotItem[];
  notes: string;
  quarantineOnMissing: boolean;
}

function formatScheduledLabel(date: Date): string {
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function ReturnBookingModal({
  booking,
  currencySymbol,
  onClose,
  onConfirm,
  isPending = false,
  categories = [],
  assetCategoriesById,
}: ReturnBookingModalProps) {
  const [returnTimeInput, setReturnTimeInput] = useState(() =>
    formatDateTimeLocalInput(new Date()),
  );
  const [feeInput, setFeeInput] = useState('');
  const [isFeeEdited, setIsFeeEdited] = useState(false);
  const [waiveFee, setWaiveFee] = useState(false);
  const [waiveReason, setWaiveReason] = useState('');
  const [error, setError] = useState('');

  // Condition inspection state (per asset)
  const [handoverEventsByAsset, setHandoverEventsByAsset] = useState<
    Record<string, ApiConditionEvent>
  >({});
  const [handoverPhotosByAsset, setHandoverPhotosByAsset] = useState<
    Record<string, ApiConditionPhoto[]>
  >({});
  const [returnPhotosByAsset, setReturnPhotosByAsset] = useState<
    Record<string, ApiConditionPhoto[]>
  >({});
  const [draftsByAsset, setDraftsByAsset] = useState<Record<string, ReturnAssetDraft>>({});
  const [activeAssetIdx, setActiveAssetIdx] = useState(0);
  const [conditionDirty, setConditionDirty] = useState(false);

  // Optional inline damage fee entry (uses exact existing POST /payments damage_fee path)
  const [recordDamageFee, setRecordDamageFee] = useState(false);
  const [damageFeeAmount, setDamageFeeAmount] = useState('');
  const [damageFeeNote, setDamageFeeNote] = useState('');
  const [damageFeePhotoIds, setDamageFeePhotoIds] = useState<Set<string>>(new Set());
  const [postingDamageFee, setPostingDamageFee] = useState(false);

  const isDemo = isDemoSessionActive();

  const assetsList = useMemo(() => {
    if (!booking) return [];
    if (booking.rentedAssets && booking.rentedAssets.length > 0) {
      return booking.rentedAssets.filter((ra): ra is typeof ra & { id: string } => Boolean(ra.id));
    }
    if (booking.assetId) {
      return [{ id: booking.assetId, name: booking.assetName, rate: 0 }];
    }
    return [];
  }, [booking]);

  const dailyRateSum = useMemo(
    () => (booking ? getBookingDailyRateSum(booking) : 0),
    [booking],
  );

  const scheduledReturnAt = useMemo(
    () =>
      booking
        ? getScheduledReturnAt(booking.returnAt || booking.rawEndDate || booking.endDate)
        : new Date(NaN),
    [booking],
  );

  const parsedReturnAt = useMemo(() => {
    const d = new Date(returnTimeInput);
    return isNaN(d.getTime()) ? new Date(NaN) : d;
  }, [returnTimeInput]);

  const calculation = useMemo(() => {
    if (!booking) return null;
    return calculateLateFee({
      scheduledEndDate: booking.returnAt || booking.rawEndDate || booking.endDate,
      actualReturnAt: parsedReturnAt,
      dailyRateSum,
      currencySymbol,
    });
  }, [booking, parsedReturnAt, dailyRateSum, currencySymbol]);

  useEffect(() => {
    if (!booking) return;
    const nowInput = formatDateTimeLocalInput(new Date());
    setReturnTimeInput(nowInput);
    setIsFeeEdited(false);
    setWaiveFee(false);
    setWaiveReason('');
    setError('');
    setActiveAssetIdx(0);
    setConditionDirty(false);
    setRecordDamageFee(false);
    setDamageFeeAmount('');
    setDamageFeeNote('');
    setDamageFeePhotoIds(new Set());
    setHandoverEventsByAsset({});
    setHandoverPhotosByAsset({});
    setReturnPhotosByAsset({});

    const initialCalc = calculateLateFee({
      scheduledEndDate: booking.returnAt || booking.rawEndDate || booking.endDate,
      actualReturnAt: new Date(nowInput),
      dailyRateSum: getBookingDailyRateSum(booking),
      currencySymbol,
    });
    setFeeInput(initialCalc.isLate ? String(initialCalc.calculatedFee) : '');

    // Seed default drafts per asset
    const initialDrafts: Record<string, ReturnAssetDraft> = {};
    for (const asset of assetsList) {
      const meta = assetCategoriesById?.[asset.id];
      const cat = meta?.categoryId
        ? categories.find((c) => c.id === meta.categoryId)
        : undefined;
      const template = resolveChecklistTemplate(
        cat?.checklistTemplate ?? null,
        cat?.title || meta?.name || asset.name,
      );
      initialDrafts[asset.id] = {
        checklist: initChecklistSnapshot(template),
        notes: '',
        quarantineOnMissing: false,
      };
    }
    setDraftsByAsset(initialDrafts);

    // Fetch existing handover condition evidence (side-by-side comparison)
    let cancelled = false;
    if (typeof bookingsApi.getCondition === 'function') {
      bookingsApi
        .getCondition(booking.id)
        .then((res) => {
          if (cancelled || !res) return;
          const hEvents: Record<string, ApiConditionEvent> = {};
          const hPhotos: Record<string, ApiConditionPhoto[]> = {};
          const rPhotos: Record<string, ApiConditionPhoto[]> = {};

          for (const ev of res.events || []) {
            if (ev.event_type === 'handover') hEvents[ev.asset_id] = ev;
          }
          for (const photo of res.photos || []) {
            if (photo.event_type === 'handover') {
              hPhotos[photo.asset_id] = [...(hPhotos[photo.asset_id] || []), photo];
            } else {
              rPhotos[photo.asset_id] = [...(rPhotos[photo.asset_id] || []), photo];
            }
          }

          setHandoverEventsByAsset(hEvents);
          setHandoverPhotosByAsset(hPhotos);
          setReturnPhotosByAsset(rPhotos);

          // Pre-populate return checklist items from handover snapshot so comparison aligns 1:1
          setDraftsByAsset((prev) => {
            const next = { ...prev };
            for (const ev of res.events || []) {
              if (ev.event_type === 'return' && ev.checklist_snapshot.length > 0) {
                next[ev.asset_id] = {
                  checklist: ev.checklist_snapshot,
                  notes: ev.notes || '',
                  quarantineOnMissing: ev.quarantine_requested,
                };
              } else if (ev.event_type === 'handover' && ev.checklist_snapshot.length > 0 && !next[ev.asset_id]?.checklist.some((i) => i.status !== 'ok')) {
                next[ev.asset_id] = {
                  checklist: ev.checklist_snapshot.map((item) => ({
                    id: item.id,
                    label: item.label,
                    status: 'ok' as const,
                  })),
                  notes: '',
                  quarantineOnMissing: false,
                };
              }
            }
            return next;
          });
        })
        .catch(() => {
          // Non-blocking: return can still complete cleanly
        });
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking?.id, currencySymbol]);

  // Keep pre-filled fee synced with calculated fee when user adjusts return time (unless edited manually)
  useEffect(() => {
    if (!calculation || isFeeEdited) return;
    setFeeInput(calculation.isLate ? String(calculation.calculatedFee) : '');
  }, [calculation, isFeeEdited]);

  const ledger = booking ? getBookingLedger(booking) : null;
  const parsedFeeAmount = Number(feeInput);
  const effectiveLateFee =
    calculation?.isLate && !waiveFee && Number.isFinite(parsedFeeAmount) && parsedFeeAmount > 0
      ? Math.round(parsedFeeAmount * 100) / 100
      : 0;
  const parsedDamageAmount =
    recordDamageFee && Number.isFinite(Number(damageFeeAmount)) && Number(damageFeeAmount) > 0
      ? Math.round(Number(damageFeeAmount) * 100) / 100
      : 0;
  const projectedBalanceDue = (ledger?.amountDue ?? 0) + effectiveLateFee + parsedDamageAmount;

  const toggleDamagePhoto = (photoId: string) => {
    setDamageFeePhotoIds((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      return next;
    });
  };

  const currentAsset = assetsList[activeAssetIdx] || assetsList[0];
  const currentDraft = currentAsset ? draftsByAsset[currentAsset.id] : undefined;
  const currentFlags = currentDraft
    ? summarizeChecklistFlags(currentDraft.checklist)
    : { hasDamage: false, hasMissing: false, damagedCount: 0, missingCount: 0, okCount: 0 };

  const anyAssetHasDamage = useMemo(
    () =>
      Object.values(draftsByAsset).some(
        (d) => summarizeChecklistFlags(d.checklist).hasDamage,
      ),
    [draftsByAsset],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !calculation) return;

    if (!returnTimeInput || isNaN(parsedReturnAt.getTime())) {
      setError('Please enter a valid actual return date and time.');
      return;
    }

    if (calculation.isLate && !waiveFee) {
      if (feeInput !== '' && (!Number.isFinite(parsedFeeAmount) || parsedFeeAmount < 0)) {
        setError('Late fee must be 0 or a positive amount.');
        return;
      }
    }

    if (recordDamageFee) {
      const amt = Number(damageFeeAmount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setError('Damage fee amount must be greater than 0 (or uncheck Record Damage Fee).');
        return;
      }
    }

    setError('');

    // If user entered a damage fee, post it using the EXACT existing damage_fee ledger endpoint
    // BEFORE completing the return (so linked photo IDs attach cleanly while return photos are valid).
    if (recordDamageFee && parsedDamageAmount > 0 && !isDemo && typeof bookingsApi.addPayment === 'function') {
      setPostingDamageFee(true);
      try {
        const res = await bookingsApi.addPayment(booking.id, {
          amount: parsedDamageAmount,
          kind: 'damage_fee',
          method: 'Cash',
          note: damageFeeNote.trim() || 'Damage fee recorded at return',
        });
        const photoIds = Array.from(damageFeePhotoIds);
        if (photoIds.length > 0 && typeof bookingsApi.linkConditionPhotosToPayment === 'function') {
          await bookingsApi
            .linkConditionPhotosToPayment(booking.id, res.payment.id, photoIds)
            .catch(() => {
              toast.warning('Damage fee recorded, but photo link could not be saved.');
            });
        }
      } catch (err) {
        setPostingDamageFee(false);
        setError(err instanceof Error ? err.message : 'Failed to post damage fee.');
        return;
      } finally {
        setPostingDamageFee(false);
      }
    }

    const payload: ReturnBookingPayload = {
      actual_return_at: parsedReturnAt.toISOString(),
      calculated_late_fee: calculation.isLate ? calculation.calculatedFee : 0,
    };

    if (calculation.isLate) {
      if (waiveFee) {
        payload.late_fee_waived = true;
        payload.late_fee_amount = 0;
        if (waiveReason.trim()) payload.waive_reason = waiveReason.trim();
      } else if (effectiveLateFee > 0) {
        payload.late_fee_amount = effectiveLateFee;
        if (isFeeEdited && effectiveLateFee !== calculation.calculatedFee) {
          payload.late_fee_adjusted = true;
        }
        payload.late_fee_note = isFeeEdited
          ? `Late return fee (adjusted; calculated ${currencySymbol}${calculation.calculatedFee}): ${calculation.explanation}`
          : `Late return fee: ${calculation.explanation}`;
      }
    }

    // Attach condition payload whenever user interacted with checklist, added notes, or uploaded return photos
    const conditionEntries: ReturnConditionEntryPayload[] = [];
    if (!isDemo && (conditionDirty || Object.values(returnPhotosByAsset).some((arr) => arr.length > 0) || recordDamageFee)) {
      for (const asset of assetsList) {
        const draft = draftsByAsset[asset.id];
        if (!draft) continue;
        conditionEntries.push({
          asset_id: asset.id,
          checklist_snapshot: draft.checklist,
          notes: draft.notes.trim() || null,
          quarantine_on_missing: draft.quarantineOnMissing,
        });
      }
    }
    if (conditionEntries.length > 0) {
      payload.condition = conditionEntries;
    }

    onConfirm(payload);
  };

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      title="Return Booking"
      subtitle={booking ? `${booking.customerName} · ${booking.assetName}` : undefined}
      size={assetsList.length > 0 ? 'xl' : 'md'}
    >
      {booking && calculation && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="bg-surface-field border-edge grid grid-cols-1 gap-3 rounded-xl border p-3.5 text-xs sm:grid-cols-2">
            <div>
              <span className="text-ink-muted block text-[10px] font-bold tracking-wider uppercase">
                Scheduled Return
              </span>
              <span className="text-ink mt-0.5 block font-bold tabular-nums">
                {booking.bookingTimezone
                  ? formatShopDateTime(scheduledReturnAt, booking.bookingTimezone)
                  : formatScheduledLabel(scheduledReturnAt)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block text-[10px] font-bold tracking-wider uppercase">
                Daily Rate Sum
              </span>
              <span className="text-ink mt-0.5 block font-bold tabular-nums">
                {currencySymbol}
                {dailyRateSum.toLocaleString('en-IN')}/day
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="actual-return-time"
              className="text-ink-muted ml-0.5 flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase"
            >
              <Clock className="h-3.5 w-3.5" />
              Actual Return Date &amp; Time
            </label>
            <input
              id="actual-return-time"
              type="datetime-local"
              value={returnTimeInput}
              onChange={(e) => {
                setReturnTimeInput(e.target.value);
                if (error) setError('');
              }}
              className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand focus:bg-surface w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium focus:ring-2 focus:outline-none"
            />
            {returnTimeInput && !isNaN(new Date(returnTimeInput).getTime()) && (
              <p className="text-ink-muted ml-0.5 text-[11px]">
                Selected:{' '}
                <strong className="text-ink">
                  {formatShopDateTime(new Date(returnTimeInput), booking.bookingTimezone)}
                </strong>
              </p>
            )}
          </div>

          {/* Side-by-side Handover vs Return Condition Comparison */}
          {assetsList.length > 0 && currentAsset && currentDraft && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Camera className="text-brand h-4 w-4" />
                  <span className="text-ink text-xs font-bold tracking-wider uppercase">
                    Condition Check — Side by Side
                  </span>
                </div>
                {assetsList.length > 1 && (
                  <div className="flex flex-wrap gap-1" role="tablist" aria-label="Return assets">
                    {assetsList.map((asset, idx) => (
                      <button
                        key={asset.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === activeAssetIdx}
                        onClick={() => setActiveAssetIdx(idx)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                          idx === activeAssetIdx
                            ? 'bg-brand text-brand-contrast border-brand'
                            : 'bg-surface border-edge-strong text-ink-secondary hover:bg-surface-muted'
                        }`}
                      >
                        {asset.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <ConditionSideBySideView
                assetName={currentAsset.name}
                handoverEvent={handoverEventsByAsset[currentAsset.id]}
                handoverPhotos={handoverPhotosByAsset[currentAsset.id] || []}
                returnPhotos={returnPhotosByAsset[currentAsset.id] || []}
                returnCaptureSlot={
                  <div className="space-y-3">
                    <ConditionPhotoPicker
                      bookingId={booking.id}
                      assetId={currentAsset.id}
                      eventType="return"
                      photos={returnPhotosByAsset[currentAsset.id] || []}
                      onPhotosChange={(next) =>
                        setReturnPhotosByAsset((prev) => ({ ...prev, [currentAsset.id]: next }))
                      }
                      isDemo={isDemo}
                      selectableForDamageFee={recordDamageFee}
                      selectedPhotoIds={damageFeePhotoIds}
                      onToggleSelectPhoto={toggleDamagePhoto}
                    />

                    <ConditionChecklistEditor
                      items={currentDraft.checklist}
                      readOnly={isDemo}
                      compact
                      onChange={(nextChecklist) => {
                        setConditionDirty(true);
                        setDraftsByAsset((prev) => ({
                          ...prev,
                          [currentAsset.id]: {
                            ...prev[currentAsset.id],
                            checklist: nextChecklist,
                          },
                        }));
                      }}
                    />

                    {currentFlags.hasDamage && (
                      <div
                        role="alert"
                        className="border-danger-border bg-danger-tint text-danger flex items-start gap-2 rounded-xl border p-2.5 text-[11px] font-semibold"
                      >
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          Damage marked — <strong>{currentAsset.name}</strong> will be automatically
                          quarantined (blocked from booking) and a Pending maintenance ticket will
                          be created until cleared.
                        </span>
                      </div>
                    )}

                    {currentFlags.hasMissing && !currentFlags.hasDamage && (
                      <div className="border-warning-border bg-warning-tint space-y-2 rounded-xl border p-2.5 text-[11px]">
                        <div className="text-warning flex items-start gap-2 font-semibold">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>
                            Missing item(s) flagged — asset stays bookable unless you quarantine it
                            below.
                          </span>
                        </div>
                        <label className="text-ink flex cursor-pointer items-center gap-2 font-semibold">
                          <input
                            type="checkbox"
                            checked={currentDraft.quarantineOnMissing}
                            disabled={isDemo}
                            onChange={(e) => {
                              setConditionDirty(true);
                              setDraftsByAsset((prev) => ({
                                ...prev,
                                [currentAsset.id]: {
                                  ...prev[currentAsset.id],
                                  quarantineOnMissing: e.target.checked,
                                },
                              }));
                            }}
                            className="accent-warning h-4 w-4 rounded"
                          />
                          <span>Quarantine asset until missing item is resolved</span>
                        </label>
                      </div>
                    )}

                    {!isDemo && (
                      <input
                        type="text"
                        placeholder="Optional return condition note"
                        value={currentDraft.notes}
                        onChange={(e) => {
                          setConditionDirty(true);
                          setDraftsByAsset((prev) => ({
                            ...prev,
                            [currentAsset.id]: {
                              ...prev[currentAsset.id],
                              notes: e.target.value,
                            },
                          }));
                        }}
                        className="border-edge-strong bg-surface text-ink focus:ring-focus focus:border-brand h-9 w-full rounded-xl border px-3 text-xs focus:ring-2 focus:outline-none"
                      />
                    )}
                  </div>
                }
              />

              {/* Optional Damage Fee Entry (exact existing damage_fee ledger math) */}
              {!isDemo && (
                <div className="border-edge bg-surface-field rounded-xl border p-3.5">
                  <label className="text-ink flex cursor-pointer items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={recordDamageFee}
                      onChange={(e) => {
                        setRecordDamageFee(e.target.checked);
                        if (error) setError('');
                      }}
                      className="accent-danger h-4 w-4 rounded"
                    />
                    <Receipt className="text-danger h-3.5 w-3.5" />
                    <span>
                      Charge Damage Fee (adds standard <code>damage_fee</code> ledger row)
                    </span>
                  </label>
                  {anyAssetHasDamage && !recordDamageFee && (
                    <p className="text-ink-muted mt-1 ml-6 text-[11px]">
                      Damage was flagged above. Check this box if you want to post a damage fee now.
                    </p>
                  )}

                  {recordDamageFee && (
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="damage-fee-amount"
                          className="text-ink-muted mb-1 block text-[10px] font-bold tracking-wider uppercase"
                        >
                          Damage Fee ({currencySymbol})
                        </label>
                        <input
                          id="damage-fee-amount"
                          type="number"
                          min="0.01"
                          step="any"
                          placeholder="e.g. 750"
                          value={damageFeeAmount}
                          onChange={(e) => {
                            setDamageFeeAmount(e.target.value);
                            if (error) setError('');
                          }}
                          className="border-edge-strong bg-surface text-ink focus:ring-focus focus:border-brand h-9 w-full rounded-lg border px-2.5 text-xs font-bold tabular-nums focus:ring-2 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="damage-fee-note"
                          className="text-ink-muted mb-1 block text-[10px] font-bold tracking-wider uppercase"
                        >
                          Damage Note
                        </label>
                        <input
                          id="damage-fee-note"
                          type="text"
                          placeholder="e.g. Cracked lens cap / body scratch"
                          value={damageFeeNote}
                          onChange={(e) => setDamageFeeNote(e.target.value)}
                          className="border-edge-strong bg-surface text-ink focus:ring-focus focus:border-brand h-9 w-full rounded-lg border px-2.5 text-xs focus:ring-2 focus:outline-none"
                        />
                      </div>
                      <p className="text-ink-muted sm:col-span-2 text-[11px]">
                        Tap <strong>Link Fee</strong> on any uploaded return photo above to link it
                        as evidence ({damageFeePhotoIds.size} linked). Linked photos cannot be
                        deleted.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {!calculation.isLate ? (
            <div className="border-success-border bg-success-tint text-success flex items-start gap-2.5 rounded-xl border p-3.5 text-xs">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="font-semibold">{calculation.explanation}</p>
            </div>
          ) : (
            <div className="border-warning-border bg-warning-tint space-y-3 rounded-xl border p-3.5">
              <div className="text-warning flex items-start gap-2 text-xs">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Late Return — {calculation.overdueLabel} overdue</p>
                  <p className="mt-0.5 tabular-nums">{calculation.explanation}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="late-fee-amount"
                    className="text-ink text-[11px] font-bold tracking-wider uppercase"
                  >
                    Late Fee ({currencySymbol})
                  </label>
                  {isFeeEdited && !waiveFee && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsFeeEdited(false);
                        setFeeInput(String(calculation.calculatedFee));
                      }}
                      className="text-brand-text inline-flex min-h-8 cursor-pointer items-center gap-1 py-1 text-[11px] font-bold hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset ({currencySymbol}
                      {calculation.calculatedFee.toLocaleString('en-IN')})
                    </button>
                  )}
                </div>
                <input
                  id="late-fee-amount"
                  type="number"
                  min="0"
                  step="any"
                  disabled={waiveFee}
                  value={waiveFee ? '0' : feeInput}
                  onChange={(e) => {
                    setFeeInput(e.target.value);
                    setIsFeeEdited(true);
                    if (error) setError('');
                  }}
                  className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand w-full rounded-xl border px-3.5 py-2.5 text-sm font-bold tabular-nums focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                />
                {waiveFee && (
                  <p className="text-ink-secondary text-[11px]">
                    Late fee waived — no ledger charge row will be posted.
                  </p>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={waiveFee}
                  onChange={(e) => {
                    setWaiveFee(e.target.checked);
                    if (error) setError('');
                  }}
                  className="accent-brand h-4 w-4 rounded"
                />
                <span className="text-ink">Waive late fee</span>
              </label>

              {waiveFee && (
                <div className="space-y-1">
                  <label
                    htmlFor="waive-reason"
                    className="text-ink-muted block text-[11px] font-bold tracking-wider uppercase"
                  >
                    Waiver Reason (Optional)
                  </label>
                  <input
                    id="waive-reason"
                    type="text"
                    placeholder="e.g. Goodwill waiver for repeat customer"
                    value={waiveReason}
                    onChange={(e) => setWaiveReason(e.target.value)}
                    className="bg-surface-field border-edge-strong text-ink focus:ring-focus focus:border-brand w-full rounded-xl border px-3 py-2 text-xs focus:ring-2 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {ledger && (
            <div className="bg-surface-field border-edge space-y-1.5 rounded-xl border p-3.5 text-xs">
              <div className="text-ink-secondary flex items-center justify-between">
                <span>Current Balance Due</span>
                <span className="tabular-nums">
                  {currencySymbol}
                  {ledger.amountDue.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              {effectiveLateFee > 0 && (
                <div className="text-danger flex items-center justify-between font-semibold">
                  <span>Late Fee to Add</span>
                  <span className="tabular-nums">
                    +{currencySymbol}
                    {effectiveLateFee.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
              {parsedDamageAmount > 0 && (
                <div className="text-danger flex items-center justify-between font-semibold">
                  <span>Damage Fee to Add</span>
                  <span className="tabular-nums">
                    +{currencySymbol}
                    {parsedDamageAmount.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
              <div className="border-edge text-ink flex items-center justify-between border-t pt-1.5 font-bold">
                <span>Projected Balance Due</span>
                <span className="tabular-nums">
                  {currencySymbol}
                  {projectedBalanceDue.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </div>
              {(ledger.depositBalance > 0 || ledger.depositHeld > 0) && (
                <div className="text-brand flex items-center justify-between">
                  <span>Deposit Refundable</span>
                  <span className="font-semibold tabular-nums">
                    {currencySymbol}
                    {ledger.depositBalance.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="text-danger text-xs font-semibold">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isPending || postingDamageFee}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isPending || postingDamageFee}
              className="bg-success text-success-contrast hover:bg-success/90 border-transparent"
            >
              {effectiveLateFee + parsedDamageAmount > 0
                ? `Confirm Return (+${currencySymbol}${(effectiveLateFee + parsedDamageAmount).toLocaleString('en-IN')})`
                : 'Confirm Return'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
