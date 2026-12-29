import { useState } from 'react';
import { Camera, Clock, Link2, Lock } from 'lucide-react';
import type { ApiConditionEvent, ApiConditionPhoto } from '@/types/api';
import { ConditionChecklistEditor } from './ConditionChecklistEditor';
import { ConditionLightbox } from './ConditionLightbox';

interface ConditionSideBySideViewProps {
  assetName: string;
  handoverEvent?: ApiConditionEvent | null;
  handoverPhotos: ApiConditionPhoto[];
  returnEvent?: ApiConditionEvent | null;
  returnPhotos: ApiConditionPhoto[];
  returnCaptureSlot?: React.ReactNode;
}

function formatEventTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function PhotoStrip({
  photos,
  label,
  onSelect,
}: {
  photos: ApiConditionPhoto[];
  label: string;
  onSelect: (photo: ApiConditionPhoto) => void;
}) {
  const ready = photos.filter((p) => p.status === 'ready');
  if (ready.length === 0) {
    return (
      <p className="text-ink-muted py-1 text-[11px] italic">No {label.toLowerCase()} photos.</p>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {ready.map((photo) => {
        const isLinked = (photo.linked_payment_ids?.length ?? 0) > 0;
        return (
          <button
            key={photo.id}
            type="button"
            onClick={() => onSelect(photo)}
            className="bg-surface-muted border-edge relative aspect-square cursor-pointer overflow-hidden rounded-lg border"
            aria-label={`View ${label} photo`}
          >
            {photo.signed_url ? (
              <img
                src={photo.signed_url}
                alt={photo.caption || `${label} photo`}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="text-ink-muted flex h-full w-full items-center justify-center text-[9px]">
                Expired
              </div>
            )}
            {isLinked && (
              <span
                title="Linked to damage fee"
                className="bg-danger absolute top-1 left-1 flex h-4 w-4 items-center justify-center rounded-full text-white"
              >
                <Link2 className="h-2.5 w-2.5" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ConditionSideBySideView({
  assetName,
  handoverEvent,
  handoverPhotos,
  returnEvent,
  returnPhotos,
  returnCaptureSlot,
}: ConditionSideBySideViewProps) {
  const [previewPhoto, setPreviewPhoto] = useState<ApiConditionPhoto | null>(null);
  const [mobileTab, setMobileTab] = useState<'return' | 'handover'>('return');

  return (
    <div className="border-edge bg-surface rounded-2xl border p-3.5 shadow-xs sm:p-4">
      <div className="border-edge mb-3 flex flex-wrap items-center justify-between gap-2 border-b pb-2">
        <div className="flex items-center gap-2">
          <Camera className="text-brand h-4 w-4 shrink-0" />
          <h4 className="text-ink text-sm font-bold">{assetName}</h4>
        </div>
        {/* Narrow mobile quick toggle */}
        <div className="bg-surface-muted flex rounded-lg p-0.5 text-[11px] font-bold md:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('handover')}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition-colors ${
              mobileTab === 'handover' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
            }`}
          >
            Handover ({handoverPhotos.filter((p) => p.status === 'ready').length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('return')}
            className={`cursor-pointer rounded-md px-2.5 py-1 transition-colors ${
              mobileTab === 'return' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
            }`}
          >
            Return
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Left: Handover Evidence */}
        <div
          className={`space-y-3 ${mobileTab === 'handover' ? 'block' : 'hidden'} md:block md:border-r md:border-edge md:pr-4`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-brand-text bg-brand-tint border-brand/25 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase">
              Handover
            </span>
            <div className="text-ink-muted flex items-center gap-2 text-[10px]">
              {handoverEvent?.locked_at && (
                <span className="inline-flex items-center gap-0.5 font-semibold">
                  <Lock className="h-2.5 w-2.5" />
                  Locked
                </span>
              )}
              {handoverEvent && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {formatEventTime(handoverEvent.recorded_at)}
                </span>
              )}
            </div>
          </div>

          <PhotoStrip
            photos={handoverPhotos}
            label="Handover"
            onSelect={(p) => setPreviewPhoto(p)}
          />

          <ConditionChecklistEditor
            items={handoverEvent?.checklist_snapshot || []}
            readOnly
            compact
          />

          {handoverEvent?.notes && (
            <p className="text-ink-secondary bg-surface-field border-edge rounded-lg border p-2 text-[11px]">
              {handoverEvent.notes}
            </p>
          )}
        </div>

        {/* Right: Return Evidence / Capture */}
        <div className={`space-y-3 ${mobileTab === 'return' ? 'block' : 'hidden'} md:block`}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-info bg-info-tint border-info-border inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase">
              Return
            </span>
            {returnEvent && (
              <div className="text-ink-muted flex items-center gap-2 text-[10px]">
                {returnEvent.locked_at && (
                  <span className="inline-flex items-center gap-0.5 font-semibold">
                    <Lock className="h-2.5 w-2.5" />
                    Locked
                  </span>
                )}
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Clock className="h-3 w-3" />
                  {formatEventTime(returnEvent.recorded_at)}
                </span>
              </div>
            )}
          </div>

          {returnCaptureSlot ? (
            returnCaptureSlot
          ) : (
            <>
              <PhotoStrip
                photos={returnPhotos}
                label="Return"
                onSelect={(p) => setPreviewPhoto(p)}
              />
              <ConditionChecklistEditor
                items={returnEvent?.checklist_snapshot || []}
                readOnly
                compact
              />
              {returnEvent?.notes && (
                <p className="text-ink-secondary bg-surface-field border-edge rounded-lg border p-2 text-[11px]">
                  {returnEvent.notes}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      <ConditionLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </div>
  );
}
