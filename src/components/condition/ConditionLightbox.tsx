import { useEffect } from 'react';
import { Camera, Clock, Link2, User, X } from 'lucide-react';
import type { ApiConditionPhoto } from '@/types/api';

interface ConditionLightboxProps {
  photo: ApiConditionPhoto | null;
  previewUrl?: string | null;
  onClose: () => void;
}

export function ConditionLightbox({ photo, previewUrl, onClose }: ConditionLightboxProps) {
  useEffect(() => {
    if (!photo && !previewUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [photo, previewUrl, onClose]);

  const src = previewUrl || photo?.signed_url;
  if (!photo || !src) return null;

  const isLinkedToFee = (photo.linked_payment_ids?.length ?? 0) > 0;
  const formattedTime = photo.uploaded_at
    ? new Date(photo.uploaded_at).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      })
    : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Condition photo preview"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-surface border-edge-strong relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-edge flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                photo.event_type === 'handover'
                  ? 'bg-brand-tint text-brand-text border-brand/25 border'
                  : 'bg-info-tint text-info border-info-border border'
              }`}
            >
              <Camera className="h-3 w-3" />
              {photo.event_type}
            </span>
            {isLinkedToFee && (
              <span className="bg-danger-tint text-danger border-danger-border inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold">
                <Link2 className="h-3 w-3" />
                Linked to Damage Fee
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="text-ink-muted hover:bg-surface-muted hover:text-ink flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center bg-black/90 p-2">
          <img
            src={src}
            alt={photo.caption || `${photo.event_type} condition photo`}
            className="max-h-[68vh] w-auto max-w-full rounded-lg object-contain"
          />
        </div>

        <div className="border-edge bg-surface-field flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs">
          <div className="text-ink-secondary flex flex-wrap items-center gap-3">
            {formattedTime && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {formattedTime}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-mono text-[11px]">
              <User className="h-3.5 w-3.5" />
              {photo.uploaded_by.slice(0, 8)}
            </span>
          </div>
          {photo.caption && <p className="text-ink font-medium">{photo.caption}</p>}
        </div>
      </div>
    </div>
  );
}
