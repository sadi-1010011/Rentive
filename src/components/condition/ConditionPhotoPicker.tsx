import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { bookingsApi } from '@/api';
import { CONDITION_PHOTO_MAX_PER_EVENT } from '@/lib/domain/conditionChecklists';
import { compressConditionImage, validateConditionImageFile } from '@/lib/imageCompression';
import { DEMO_READ_ONLY_MESSAGE, isDemoSessionActive } from '@/lib/demoSession';
import { toast } from '@/hooks/useToast';
import { getErrorMessage, type ApiConditionPhoto, type ConditionEventType } from '@/types/api';
import { ConditionLightbox } from './ConditionLightbox';

export interface LocalPhotoUploadItem {
  localId: string;
  photoId?: string;
  file: File;
  previewUrl: string;
  status: 'compressing' | 'uploading' | 'failed';
  error?: string;
}

interface ConditionPhotoPickerProps {
  bookingId: string;
  assetId: string;
  eventType: ConditionEventType;
  photos: ApiConditionPhoto[];
  onPhotosChange: (next: ApiConditionPhoto[]) => void;
  locked?: boolean;
  lockedReason?: string;
  isDemo?: boolean;
  selectableForDamageFee?: boolean;
  selectedPhotoIds?: ReadonlySet<string>;
  onToggleSelectPhoto?: (photoId: string) => void;
  onUploadFailureChange?: (hasFailures: boolean) => void;
}

export function ConditionPhotoPicker({
  bookingId,
  assetId,
  eventType,
  photos,
  onPhotosChange,
  locked = false,
  lockedReason,
  isDemo = false,
  selectableForDamageFee = false,
  selectedPhotoIds,
  onToggleSelectPhoto,
  onUploadFailureChange,
}: ConditionPhotoPickerProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localUploads, setLocalUploads] = useState<LocalPhotoUploadItem[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<ApiConditionPhoto | null>(null);
  const [localWarning, setLocalWarning] = useState<string | null>(null);

  const effectiveDemo = isDemo || isDemoSessionActive();
  const readyPhotos = photos.filter((p) => p.status === 'ready');
  const pendingServerPhotos = photos.filter((p) => p.status === 'pending');

  // Quota counts ready server photos + pending server photos + local uploads without a server photoId yet
  const localUnregisteredCount = localUploads.filter((u) => !u.photoId).length;
  const totalUsedSlots = readyPhotos.length + pendingServerPhotos.length + localUnregisteredCount;
  const remainingSlots = Math.max(0, CONDITION_PHOTO_MAX_PER_EVENT - totalUsedSlots);

  const syncFailureFlag = (nextLocals: LocalPhotoUploadItem[]) => {
    onUploadFailureChange?.(nextLocals.some((item) => item.status === 'failed'));
  };

  const updateLocal = (localId: string, updater: (prev: LocalPhotoUploadItem) => LocalPhotoUploadItem) => {
    setLocalUploads((prev) => {
      const next = prev.map((item) => (item.localId === localId ? updater(item) : item));
      syncFailureFlag(next);
      return next;
    });
  };

  const removeLocal = (localId: string) => {
    setLocalUploads((prev) => {
      const target = prev.find((i) => i.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((item) => item.localId !== localId);
      syncFailureFlag(next);
      return next;
    });
  };

  const uploadSingleItem = async (
    localId: string,
    sourceFile: File,
    existingPhotoId?: string,
  ): Promise<void> => {
    let fileToUpload = sourceFile;
    let photoIdToUse = existingPhotoId;

    try {
      // Compress only when we don't already have a confirmed compressed retry blob
      if (!existingPhotoId) {
        updateLocal(localId, (item) => ({ ...item, status: 'compressing', error: undefined }));
        const compressed = await compressConditionImage(sourceFile);
        fileToUpload = compressed.file;
        updateLocal(localId, (item) => ({
          ...item,
          file: compressed.file,
          status: 'uploading',
          error: undefined,
        }));
      } else {
        updateLocal(localId, (item) => ({ ...item, status: 'uploading', error: undefined }));
      }

      const init = await bookingsApi.requestConditionPhotoUploadUrl(bookingId, {
        asset_id: assetId,
        event_type: eventType,
        mime_type: fileToUpload.type,
        ...(photoIdToUse ? { photo_id: photoIdToUse } : {}),
      });

      if (init.alreadyConfirmed && init.photo) {
        const merged = photos.some((p) => p.id === init.photo.id)
          ? photos.map((p) => (p.id === init.photo.id ? init.photo : p))
          : [...photos, init.photo];
        onPhotosChange(merged);
        removeLocal(localId);
        return;
      }

      photoIdToUse = init.photo.id;
      updateLocal(localId, (item) => ({ ...item, photoId: init.photo.id }));

      if (!init.signedUrl) {
        throw new Error('Server did not return an upload URL.');
      }

      await bookingsApi.uploadConditionPhotoToSignedUrl(init.signedUrl, fileToUpload);

      const confirmed = await bookingsApi.confirmConditionPhoto(bookingId, {
        photo_id: init.photo.id,
        file_size_bytes: fileToUpload.size,
      });

      onPhotosChange([
        ...photos.filter((p) => p.id !== confirmed.photo.id),
        confirmed.photo,
      ]);
      removeLocal(localId);
    } catch (err) {
      const msg = getErrorMessage(err, 'Photo upload failed. You can still continue and retry.');
      updateLocal(localId, (item) => ({
        ...item,
        photoId: photoIdToUse ?? item.photoId,
        status: 'failed',
        error: msg,
      }));
      setLocalWarning('One or more photos failed to upload. Handover can still continue — retry anytime before return.');
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    if (effectiveDemo) {
      toast.error(DEMO_READ_ONLY_MESSAGE);
      return;
    }
    if (locked) {
      toast.error(lockedReason || 'Photos are locked for this event.');
      return;
    }

    setLocalWarning(null);
    const validFiles: File[] = [];
    for (const file of selected) {
      const check = validateConditionImageFile(file);
      if (!check.valid) {
        setLocalWarning(check.error || 'Unsupported file type.');
        toast.error(check.error || 'Unsupported file type.');
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    const toProcess = validFiles.slice(0, remainingSlots);
    if (validFiles.length > toProcess.length) {
      toast.error(`Maximum ${CONDITION_PHOTO_MAX_PER_EVENT} photos per asset per ${eventType}.`);
    }
    if (toProcess.length === 0) return;

    const items: LocalPhotoUploadItem[] = toProcess.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: 'compressing',
    }));

    setLocalUploads((prev) => [...prev, ...items]);

    for (const item of items) {
      await uploadSingleItem(item.localId, item.file);
    }
  };

  const handleDeletePhoto = async (photo: ApiConditionPhoto) => {
    if (effectiveDemo) {
      toast.error(DEMO_READ_ONLY_MESSAGE);
      return;
    }
    if (deletingId) return;
    setDeletingId(photo.id);
    try {
      await bookingsApi.deleteConditionPhoto(bookingId, photo.id);
      onPhotosChange(photos.filter((p) => p.id !== photo.id));
      toast.success('Condition photo removed.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove photo.'));
    } finally {
      setDeletingId(null);
    }
  };

  const canUploadMore = !locked && !effectiveDemo && remainingSlots > 0;
  const hasFailures = localUploads.some((u) => u.status === 'failed');

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ink-muted text-[11px] font-bold tracking-wider uppercase">
          {eventType === 'handover' ? 'Handover Photos' : 'Return Photos'} ({totalUsedSlots}/
          {CONDITION_PHOTO_MAX_PER_EVENT})
        </span>
        {locked && (
          <span className="text-ink-muted inline-flex items-center gap-1 text-[11px] font-semibold">
            <Lock className="h-3 w-3" />
            {lockedReason || 'Locked'}
          </span>
        )}
      </div>

      {effectiveDemo && (
        <p className="border-warning-border bg-warning-tint text-warning rounded-lg border px-2.5 py-1.5 text-[11px] font-medium">
          {DEMO_READ_ONLY_MESSAGE}
        </p>
      )}

      {(localWarning || hasFailures) && (
        <div
          role="alert"
          className="border-warning-border bg-warning-tint text-warning flex items-start gap-2 rounded-xl border p-2.5 text-[11px] font-medium"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {localWarning ||
              'Some photo uploads failed. You can finish now and retry uploading failed photos.'}
          </span>
        </div>
      )}

      {/* Upload triggers */}
      {!locked && (
        <div className="flex flex-wrap gap-2">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFilesSelected(e)}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => void handleFilesSelected(e)}
          />
          <button
            type="button"
            disabled={!canUploadMore}
            onClick={() => cameraInputRef.current?.click()}
            className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Camera className="text-brand h-3.5 w-3.5" />
            Take Photo
          </button>
          <button
            type="button"
            disabled={!canUploadMore}
            onClick={() => fileInputRef.current?.click()}
            className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-bold shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ImagePlus className="text-brand h-3.5 w-3.5" />
            Choose Files
          </button>
        </div>
      )}

      {/* Thumbnails grid */}
      {(readyPhotos.length > 0 || pendingServerPhotos.length > 0 || localUploads.length > 0) && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {readyPhotos.map((photo) => {
            const isLinked = (photo.linked_payment_ids?.length ?? 0) > 0;
            const isSelected = Boolean(selectedPhotoIds?.has(photo.id));
            return (
              <div
                key={photo.id}
                className={`bg-surface-muted relative aspect-square overflow-hidden rounded-xl border ${
                  isSelected ? 'border-danger ring-danger/40 ring-2' : 'border-edge'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(photo)}
                  className="h-full w-full cursor-pointer"
                  aria-label={`Preview ${photo.event_type} photo`}
                >
                  {photo.signed_url ? (
                    <img
                      src={photo.signed_url}
                      alt={photo.caption || `${photo.event_type} condition photo`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="text-ink-muted flex h-full w-full items-center justify-center text-[10px]">
                      Expired
                    </div>
                  )}
                </button>

                {isLinked && (
                  <span
                    title="Linked to damage fee payment"
                    className="bg-danger absolute top-1 left-1 flex h-5 w-5 items-center justify-center rounded-full text-white shadow-xs"
                  >
                    <Link2 className="h-3 w-3" />
                  </span>
                )}

                {selectableForDamageFee && onToggleSelectPhoto && (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={isSelected ? 'Unlink photo from damage fee' : 'Link photo to damage fee'}
                    onClick={() => onToggleSelectPhoto(photo.id)}
                    className={`absolute bottom-1 left-1 cursor-pointer rounded-md px-1.5 py-0.5 text-[9px] font-bold shadow-xs ${
                      isSelected ? 'bg-danger text-white' : 'bg-black/65 text-white'
                    }`}
                  >
                    {isSelected ? 'Linked' : 'Link Fee'}
                  </button>
                )}

                {!locked && !effectiveDemo && !isLinked && (
                  <button
                    type="button"
                    aria-label="Remove photo"
                    disabled={deletingId === photo.id}
                    onClick={() => void handleDeletePhoto(photo)}
                    className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-red-600 disabled:opacity-50"
                  >
                    {deletingId === photo.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Trash2 className="h-3 w-3" />
                    )}
                  </button>
                )}
              </div>
            );
          })}

          {pendingServerPhotos
            .filter((p) => !localUploads.some((l) => l.photoId === p.id))
            .map((pending) => (
              <div
                key={pending.id}
                className="border-warning-border bg-warning-tint/60 relative flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed p-1.5 text-center"
              >
                <span className="text-warning text-[9px] font-bold">Pending upload</span>
                {!effectiveDemo && (
                  <button
                    type="button"
                    disabled={deletingId === pending.id}
                    onClick={() => void handleDeletePhoto(pending)}
                    className="text-danger cursor-pointer text-[9px] font-bold hover:underline"
                  >
                    Clear slot
                  </button>
                )}
              </div>
            ))}

          {localUploads.map((item) => (
            <div
              key={item.localId}
              className="border-edge bg-surface-muted relative aspect-square overflow-hidden rounded-xl border"
            >
              <img
                src={item.previewUrl}
                alt="Uploading condition photo"
                className="h-full w-full object-cover opacity-75"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/45 p-1 text-center text-white">
                {item.status === 'failed' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void uploadSingleItem(item.localId, item.file, item.photoId)}
                      className="bg-brand hover:bg-brand-hover inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLocal(item.localId)}
                      className="cursor-pointer text-[9px] font-semibold underline"
                    >
                      Dismiss
                    </button>
                  </>
                ) : (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-[9px] font-bold">
                      {item.status === 'compressing' ? 'Compressing' : 'Uploading'}
                    </span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="text-ink-muted text-[10px]">
        JPEG, PNG, or WebP · Compressed automatically on device (EXIF/location stripped) · Max{' '}
        {CONDITION_PHOTO_MAX_PER_EVENT} photos per asset.
      </p>

      <ConditionLightbox photo={previewPhoto} onClose={() => setPreviewPhoto(null)} />
    </div>
  );
}
