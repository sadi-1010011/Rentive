import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Camera, ChevronDown, ChevronUp, Clock, FastForward } from 'lucide-react';
import { bookingsApi } from '@/api';
import { ConditionChecklistEditor, ConditionPhotoPicker } from '@/components/condition';
import { Button, Modal } from '@/components/ui';
import {
  initChecklistSnapshot,
  resolveChecklistTemplate,
  type ChecklistSnapshotItem,
} from '@/lib/domain/conditionChecklists';
import { formatShopDateTime } from '@/lib/domain/bookingTime';
import { formatDateTimeLocalInput } from '@/lib/domain/lateFee';
import { isDemoSessionActive } from '@/lib/demoSession';
import { toast } from '@/hooks/useToast';
import type { Booking, Category } from '@/types';
import type { ApiConditionPhoto } from '@/types/api';

interface HandoverConfirmDialogProps {
  booking: Booking | null;
  onClose: () => void;
  onConfirm: (actualHandoverAtIso: string) => void;
  isPending?: boolean;
  isEarly?: boolean;
  categories?: Category[];
  assetCategoriesById?: Record<string, { name?: string; categoryId?: string | null }>;
}

interface AssetDraft {
  checklist: ChecklistSnapshotItem[];
  notes: string;
}

export function HandoverConfirmDialog({
  booking,
  onClose,
  onConfirm,
  isPending = false,
  isEarly = true,
  categories = [],
  assetCategoriesById,
}: HandoverConfirmDialogProps) {
  const [handoverInput, setHandoverInput] = useState(() => formatDateTimeLocalInput(new Date()));
  const [error, setError] = useState('');
  const [showCondition, setShowCondition] = useState(true);
  const [activeAssetIdx, setActiveAssetIdx] = useState(0);
  const [draftsByAsset, setDraftsByAsset] = useState<Record<string, AssetDraft>>({});
  const [photosByAsset, setPhotosByAsset] = useState<Record<string, ApiConditionPhoto[]>>({});
  const [hasUploadFailures, setHasUploadFailures] = useState(false);
  const [conditionDirty, setConditionDirty] = useState(false);
  const [savingChecklist, setSavingChecklist] = useState(false);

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

  useEffect(() => {
    if (!booking) return;
    setHandoverInput(formatDateTimeLocalInput(new Date()));
    setError('');
    setActiveAssetIdx(0);
    setHasUploadFailures(false);
    setConditionDirty(false);
    setShowCondition(true);

    // Initialize default checklists per asset from category template or built-in defaults
    const initialDrafts: Record<string, AssetDraft> = {};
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
      };
    }
    setDraftsByAsset(initialDrafts);
    setPhotosByAsset({});

    // Load any already-uploaded handover photos/checklists gracefully (non-blocking)
    let cancelled = false;
    if (typeof bookingsApi.getCondition === 'function') {
      bookingsApi
        .getCondition(booking.id)
        .then((res) => {
          if (cancelled || !res) return;
          const nextPhotos: Record<string, ApiConditionPhoto[]> = {};
          for (const photo of res.photos || []) {
            if (photo.event_type !== 'handover') continue;
            const arr = nextPhotos[photo.asset_id] || [];
            arr.push(photo);
            nextPhotos[photo.asset_id] = arr;
          }
          setPhotosByAsset(nextPhotos);

          setDraftsByAsset((prev) => {
            const next = { ...prev };
            for (const ev of res.events || []) {
              if (ev.event_type !== 'handover' || ev.checklist_snapshot.length === 0) continue;
              next[ev.asset_id] = {
                checklist: ev.checklist_snapshot,
                notes: ev.notes || '',
              };
            }
            return next;
          });
        })
        .catch(() => {
          // Non-blocking: handover proceeds even if condition fetch fails
        });
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booking?.id]);

  const validateTime = (): string | null => {
    if (!handoverInput) {
      setError('Please enter the actual handover date and time.');
      return null;
    }
    const parsed = new Date(handoverInput);
    if (isNaN(parsed.getTime())) {
      setError('Please enter a valid date and time.');
      return null;
    }
    setError('');
    return parsed.toISOString();
  };

  const handleSkipAndHandover = () => {
    const iso = validateTime();
    if (!iso) return;
    onConfirm(iso);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const iso = validateTime();
    if (!iso || !booking) return;

    // Best-effort save checklist(s) when user interacted with checklist/notes or uploaded photos.
    // Never block handover completion if checklist/photo save fails!
    const hasUploadedPhotos = Object.values(photosByAsset).some((arr) => arr.length > 0);
    if (
      showCondition &&
      (conditionDirty || hasUploadedPhotos) &&
      !isDemo &&
      assetsList.length > 0 &&
      typeof bookingsApi.saveConditionEvent === 'function'
    ) {
      setSavingChecklist(true);
      try {
        await Promise.all(
          assetsList.map(async (asset) => {
            const draft = draftsByAsset[asset.id];
            if (!draft) return;
            await bookingsApi.saveConditionEvent(booking.id, 'handover', {
              asset_id: asset.id,
              checklist_snapshot: draft.checklist,
              notes: draft.notes.trim() || null,
            });
          }),
        );
      } catch {
        toast.warning('Handover completed, but condition checklist could not be saved. You can add it from Booking Details.');
      } finally {
        setSavingChecklist(false);
      }
    }

    if (hasUploadFailures) {
      toast.warning('Handover completed. Failed photos can be retried from Booking Details before return.');
    }

    onConfirm(iso);
  };

  const currentAsset = assetsList[activeAssetIdx] || assetsList[0];
  const currentDraft = currentAsset ? draftsByAsset[currentAsset.id] : undefined;

  return (
    <Modal
      isOpen={Boolean(booking)}
      onClose={onClose}
      title={isEarly ? 'Hand Over Early?' : 'Confirm Handover'}
      subtitle={booking ? `${booking.customerName} · ${booking.assetName}` : undefined}
      size={assetsList.length > 0 ? 'lg' : 'sm'}
      showCloseButton={false}
    >
      {booking && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {isEarly && (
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
          )}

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

          {/* Optional Condition Checklist & Photos (one-tap skippable for counter speed) */}
          {assetsList.length > 0 && (
            <div className="border-edge bg-surface-field/60 rounded-2xl border p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowCondition((prev) => !prev)}
                  className="text-ink flex cursor-pointer items-center gap-2 text-xs font-bold"
                >
                  <Camera className="text-brand h-4 w-4" />
                  <span>Condition Photos &amp; Checklist (Optional)</span>
                  {showCondition ? (
                    <ChevronUp className="text-ink-muted h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="text-ink-muted h-3.5 w-3.5" />
                  )}
                </button>
                <span className="text-ink-muted text-[10.5px]">
                  Add now or later from Booking Details before return
                </span>
              </div>

              {showCondition && currentAsset && currentDraft && (
                <div className="mt-3 space-y-3">
                  {assetsList.length > 1 && (
                    <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Booking assets">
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

                  <ConditionPhotoPicker
                    bookingId={booking.id}
                    assetId={currentAsset.id}
                    eventType="handover"
                    photos={photosByAsset[currentAsset.id] || []}
                    onPhotosChange={(next) =>
                      setPhotosByAsset((prev) => ({ ...prev, [currentAsset.id]: next }))
                    }
                    isDemo={isDemo}
                    onUploadFailureChange={setHasUploadFailures}
                  />

                  <ConditionChecklistEditor
                    items={currentDraft.checklist}
                    readOnly={isDemo}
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

                  {!isDemo && (
                    <input
                      type="text"
                      placeholder="Optional handover condition note (e.g. minor scuff on hood)"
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
              )}
            </div>
          )}

          {hasUploadFailures && (
            <div
              role="alert"
              className="border-warning-border bg-warning-tint text-warning flex items-start gap-2 rounded-xl border p-2.5 text-xs font-medium"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                A photo upload failed, but you can still finish handover now and retry from Booking
                Details before return.
              </span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-between">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isPending || savingChecklist}
            >
              Cancel
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              {assetsList.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  icon={<FastForward className="h-3.5 w-3.5" />}
                  onClick={handleSkipAndHandover}
                  disabled={isPending || savingChecklist}
                >
                  Skip &amp; Hand Over
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                loading={isPending || savingChecklist}
              >
                Confirm Handover
              </Button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
