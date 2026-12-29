import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, Check, Lock } from 'lucide-react';
import { bookingsApi } from '@/api';
import { Button } from '@/components/ui';
import { queryKeys, useBookingConditionQuery } from '@/hooks/queries';
import { toast } from '@/hooks/useToast';
import {
  initChecklistSnapshot,
  resolveChecklistTemplate,
  type ChecklistSnapshotItem,
} from '@/lib/domain/conditionChecklists';
import { isDemoSessionActive } from '@/lib/demoSession';
import type { Booking, Category } from '@/types';
import { getErrorMessage, type ApiConditionPhoto } from '@/types/api';
import { ConditionChecklistEditor } from './ConditionChecklistEditor';
import { ConditionPhotoPicker } from './ConditionPhotoPicker';
import { ConditionSideBySideView } from './ConditionSideBySideView';

interface BookingConditionSectionProps {
  booking: Booking;
  categories?: Category[];
  assetCategoriesById?: Record<string, { name?: string; categoryId?: string | null }>;
}

export function BookingConditionSection({
  booking,
  categories = [],
  assetCategoriesById,
}: BookingConditionSectionProps) {
  const queryClient = useQueryClient();
  const isDemo = isDemoSessionActive();
  const conditionQuery = useBookingConditionQuery(booking.id, Boolean(booking.id));
  const [editingAssetId, setEditingAssetId] = useState<string | null>(null);
  const [draftChecklist, setDraftChecklist] = useState<ChecklistSnapshotItem[]>([]);
  const [draftNotes, setDraftNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const assetsList =
    booking.rentedAssets && booking.rentedAssets.length > 0
      ? booking.rentedAssets.filter((ra): ra is typeof ra & { id: string } => Boolean(ra.id))
      : booking.assetId
        ? [{ id: booking.assetId, name: booking.assetName, rate: 0 }]
        : [];

  if (assetsList.length === 0) return null;

  const events = conditionQuery.data?.events || [];
  const photos = conditionQuery.data?.photos || [];
  const locks = conditionQuery.data?.locks;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.bookingCondition(booking.id) });
    for (const asset of assetsList) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.assetConditionHistory(asset.id) });
    }
  };

  const handleStartEditHandover = (assetId: string, assetName: string) => {
    const existing = events.find((e) => e.asset_id === assetId && e.event_type === 'handover');
    const meta = assetCategoriesById?.[assetId];
    const cat = meta?.categoryId ? categories.find((c) => c.id === meta.categoryId) : undefined;
    const template = resolveChecklistTemplate(
      cat?.checklistTemplate ?? null,
      cat?.title || meta?.name || assetName,
    );
    setDraftChecklist(initChecklistSnapshot(template, existing?.checklist_snapshot));
    setDraftNotes(existing?.notes || '');
    setEditingAssetId(assetId);
  };

  const handleSaveHandoverChecklist = async (assetId: string) => {
    setSaving(true);
    try {
      await bookingsApi.saveConditionEvent(booking.id, 'handover', {
        asset_id: assetId,
        checklist_snapshot: draftChecklist,
        notes: draftNotes.trim() || null,
      });
      toast.success('Handover checklist saved.');
      setEditingAssetId(null);
      invalidate();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save handover checklist.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePhotosUpdated = (_assetId: string, _eventType: 'handover' | 'return', _next: ApiConditionPhoto[]) => {
    invalidate();
  };

  return (
    <div className="bg-surface dark:bg-surface-muted border-edge space-y-3 rounded-xl border p-4 shadow-sm">
      <div className="border-edge flex items-center justify-between gap-2 border-b pb-2">
        <div className="flex items-center gap-1.5">
          <Camera className="text-brand h-3.5 w-3.5" />
          <h4 className="text-brand text-xs font-bold tracking-widest uppercase">
            Condition Photos &amp; Checklists
          </h4>
        </div>
        {locks?.returnLocked && (
          <span className="text-ink-muted inline-flex items-center gap-1 text-[10px] font-semibold">
            <Lock className="h-3 w-3" />
            Locked
          </span>
        )}
      </div>

      {conditionQuery.isLoading ? (
        <p className="text-ink-muted py-2 text-xs">Loading condition records...</p>
      ) : (
        <div className="space-y-3">
          {assetsList.map((asset) => {
            const handoverEvent = events.find(
              (e) => e.asset_id === asset.id && e.event_type === 'handover',
            );
            const returnEvent = events.find(
              (e) => e.asset_id === asset.id && e.event_type === 'return',
            );
            const handoverPhotos = photos.filter(
              (p) => p.asset_id === asset.id && p.event_type === 'handover',
            );
            const returnPhotos = photos.filter(
              (p) => p.asset_id === asset.id && p.event_type === 'return',
            );
            const handoverLocked = Boolean(locks?.handoverLockedByAsset[asset.id]);
            const canAddHandoverLater =
              !handoverLocked &&
              !isDemo &&
              !['Completed', 'Cancelled'].includes(booking.status);

            return (
              <div key={asset.id} className="space-y-2">
                <ConditionSideBySideView
                  assetName={asset.name}
                  handoverEvent={handoverEvent}
                  handoverPhotos={handoverPhotos}
                  returnEvent={returnEvent}
                  returnPhotos={returnPhotos}
                />

                {/* Allow adding/retrying handover photos & checklist after handover until return starts */}
                {canAddHandoverLater && (
                  <div className="border-edge bg-surface-field space-y-2.5 rounded-xl border p-3">
                    {editingAssetId === asset.id ? (
                      <>
                        <ConditionPhotoPicker
                          bookingId={booking.id}
                          assetId={asset.id}
                          eventType="handover"
                          photos={handoverPhotos}
                          onPhotosChange={(next) => handlePhotosUpdated(asset.id, 'handover', next)}
                          isDemo={isDemo}
                        />
                        <ConditionChecklistEditor
                          items={draftChecklist}
                          onChange={setDraftChecklist}
                          compact
                        />
                        <input
                          type="text"
                          placeholder="Handover note (optional)"
                          value={draftNotes}
                          onChange={(e) => setDraftNotes(e.target.value)}
                          className="border-edge-strong bg-surface text-ink h-8 w-full rounded-lg border px-2.5 text-xs outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 min-h-0 px-3 text-xs"
                            onClick={() => setEditingAssetId(null)}
                          >
                            Close
                          </Button>
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            icon={<Check className="h-3.5 w-3.5" />}
                            loading={saving}
                            className="h-8 min-h-0 px-3 text-xs"
                            onClick={() => void handleSaveHandoverChecklist(asset.id)}
                          >
                            Save Handover Check
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-ink-muted text-[11px]">
                          {handoverEvent || handoverPhotos.length > 0
                            ? 'Add more handover photos or update checklist before return starts.'
                            : 'No handover condition record yet — add photos & checklist before return.'}
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="h-8 min-h-0 shrink-0 px-3 text-[11px]"
                          onClick={() => handleStartEditHandover(asset.id, asset.name)}
                        >
                          {handoverEvent || handoverPhotos.length > 0 ? 'Update Handover' : 'Add Handover Check'}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
