import crypto from 'node:crypto';
import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { recordAuditLog } from '../services/audit.service';
import {
  clearAssetQuarantine,
  isHandoverLocked,
  isReturnLocked,
  loadBookingWithAssets,
  quarantineAssetForDamage,
  upsertConditionEvent,
  validateConditionEventType,
  validateConditionInput,
} from '../services/condition.service';
import { getAdminClient, type TypedSupabaseClient } from '../services/supabase';
import {
  CONDITION_CAPTION_MAX_LENGTH,
  CONDITION_PHOTO_ALLOWED_MIMES,
  CONDITION_PHOTO_BUCKET,
  CONDITION_PHOTO_MAX_BYTES,
  CONDITION_PHOTO_MAX_PER_EVENT,
  CONDITION_SIGNED_URL_TTL_SECONDS,
  buildConditionPhotoPath,
  isTenantOwnedConditionPhotoPath,
} from '../utils/conditionChecklists';
import { asyncHandler, HttpError } from '../utils/httpError';
import { optionalString, requireUuid } from '../utils/validation';

interface PhotoRow {
  id: string;
  tenant_id: string;
  booking_id: string;
  asset_id: string;
  condition_event_id: string;
  event_type: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  status: string;
  caption: string | null;
  uploaded_by: string;
  uploaded_at: string;
  created_at: string;
  updated_at: string;
}

export interface SignedPhotoDto extends PhotoRow {
  signed_url: string | null;
  signed_url_expires_in: number | null;
  linked_payment_ids: string[];
}

export async function signConditionPhotos(
  supabase: TypedSupabaseClient,
  tenantId: string,
  photos: ReadonlyArray<PhotoRow>,
  linkedPaymentIdsByPhoto?: Map<string, string[]>,
): Promise<SignedPhotoDto[]> {
  return Promise.all(
    photos.map(async (photo) => {
      const linkedPaymentIds = linkedPaymentIdsByPhoto?.get(photo.id) ?? [];
      if (
        photo.status !== 'ready' ||
        !photo.storage_path ||
        !isTenantOwnedConditionPhotoPath(photo.storage_path, tenantId)
      ) {
        return {
          ...photo,
          signed_url: null,
          signed_url_expires_in: null,
          linked_payment_ids: linkedPaymentIds,
        };
      }

      const { data: signed } = await supabase.storage
        .from(CONDITION_PHOTO_BUCKET)
        .createSignedUrl(photo.storage_path, CONDITION_SIGNED_URL_TTL_SECONDS);

      return {
        ...photo,
        signed_url: signed?.signedUrl ?? null,
        signed_url_expires_in: signed?.signedUrl ? CONDITION_SIGNED_URL_TTL_SECONDS : null,
        linked_payment_ids: linkedPaymentIds,
      };
    }),
  );
}

function sanitizeCaption(raw: unknown): string | null {
  const val = optionalString(raw);
  if (!val) return null;
  if (val.length > CONDITION_CAPTION_MAX_LENGTH) {
    throw new HttpError(400, `Photo caption cannot exceed ${CONDITION_CAPTION_MAX_LENGTH} characters.`);
  }
  return val;
}

function validateMimeType(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'Please upload a JPEG, PNG, or WebP image.');
  }
  const normalized = raw.trim().toLowerCase();
  if (!CONDITION_PHOTO_ALLOWED_MIMES.has(normalized)) {
    if (normalized.includes('heic') || normalized.includes('heif')) {
      throw new HttpError(
        400,
        'HEIC/HEIF files are not supported yet. Please take a photo with the camera or upload JPEG, PNG, or WebP.',
      );
    }
    throw new HttpError(400, 'Only JPEG, PNG, or WebP images are supported.');
  }
  return normalized;
}

function splitFolderAndFile(storagePath: string): { folder: string; fileName: string } {
  const lastSlash = storagePath.lastIndexOf('/');
  if (lastSlash <= 0 || lastSlash === storagePath.length - 1) {
    throw new HttpError(400, 'Invalid condition photo storage path.');
  }
  return {
    folder: storagePath.slice(0, lastSlash),
    fileName: storagePath.slice(lastSlash + 1),
  };
}

export const getBookingCondition = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const booking = await loadBookingWithAssets(supabase, tenantId, bookingId);

  const [eventsRes, photosRes, linksRes] = await Promise.all([
    supabase
      .from('booking_condition_events')
      .select('*')
      .eq('booking_id', bookingId)
      .eq('tenant_id', tenantId)
      .order('event_type', { ascending: true }),
    supabase
      .from('booking_condition_photos')
      .select('*')
      .eq('booking_id', bookingId)
      .eq('tenant_id', tenantId)
      .order('uploaded_at', { ascending: true }),
    supabase
      .from('condition_photo_payment_links')
      .select('payment_id, condition_photo_id')
      .eq('tenant_id', tenantId),
  ]);

  if (eventsRes.error) throw eventsRes.error;
  if (photosRes.error) throw photosRes.error;
  if (linksRes.error) throw linksRes.error;

  const events = eventsRes.data || [];
  const photos = (photosRes.data || []) as PhotoRow[];
  const photoIdSet = new Set(photos.map((p) => p.id));
  const linksByPhoto = new Map<string, string[]>();

  const bookingLinks = (linksRes.data || []).filter((l) => photoIdSet.has(l.condition_photo_id));
  for (const link of bookingLinks) {
    const existing = linksByPhoto.get(link.condition_photo_id);
    if (existing) existing.push(link.payment_id);
    else linksByPhoto.set(link.condition_photo_id, [link.payment_id]);
  }

  const signedPhotos = await signConditionPhotos(supabase, tenantId, photos, linksByPhoto);

  const readyCount = signedPhotos.filter((p) => p.status === 'ready').length;
  if (readyCount > 0 && !req.isDemo) {
    await recordAuditLog(supabase as never, {
      tenantId,
      actorUserId: tenantId,
      action: 'condition_photo_view',
      resourceType: 'booking',
      resourceId: bookingId,
      metadata: { count: readyCount },
    });
  }

  const handoverLockedByAsset: Record<string, boolean> = {};
  for (const assetId of booking.assetIds) {
    const hasReturnEvent = events.some((e) => e.asset_id === assetId && e.event_type === 'return');
    const handoverEvent = events.find((e) => e.asset_id === assetId && e.event_type === 'handover');
    handoverLockedByAsset[assetId] =
      Boolean(handoverEvent?.locked_at) ||
      isHandoverLocked({ bookingStatus: booking.status, hasReturnEvent });
  }

  res.json({
    bookingId,
    bookingStatus: booking.status,
    events,
    photos: signedPhotos,
    photoPaymentLinks: bookingLinks,
    locks: {
      handoverLockedByAsset,
      returnLocked: isReturnLocked({ bookingStatus: booking.status }),
    },
  });
});

export const saveBookingConditionEvent = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const eventType = validateConditionEventType(req.params.eventType);
  const supabase = getAdminClient();

  const booking = await loadBookingWithAssets(supabase, tenantId, bookingId);
  const allowedAssetIds = new Set(booking.assetIds);

  const input = validateConditionInput(req.body, allowedAssetIds, eventType);

  const event = await upsertConditionEvent(supabase, {
    tenantId,
    bookingId,
    bookingStatus: booking.status,
    eventType,
    input,
  });

  let quarantined = false;
  let maintenanceLogId: string | null = null;
  if (eventType === 'return' && input.quarantineReason) {
    const qRes = await quarantineAssetForDamage(supabase, {
      tenantId,
      assetId: input.assetId,
      bookingId,
      conditionEventId: event.id,
      reason: input.quarantineReason,
    });
    quarantined = true;
    maintenanceLogId = qRes.maintenanceLogId;
  }

  res.json({ event, quarantined, maintenanceLogId });
});

export const requestConditionPhotoUploadUrl = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const tenantId = requireTenantId(req);
    const bookingId = requireUuid(req.params.id, 'booking id');
    const assetId = requireUuid(req.body?.asset_id, 'asset_id');
    const eventType = validateConditionEventType(req.body?.event_type);
    const mimeType = validateMimeType(req.body?.mime_type);
    const caption = sanitizeCaption(req.body?.caption);
    const requestedPhotoId =
      req.body?.photo_id !== undefined && req.body?.photo_id !== null && req.body?.photo_id !== ''
        ? requireUuid(req.body.photo_id, 'photo_id')
        : null;

    const supabase = getAdminClient();
    const booking = await loadBookingWithAssets(supabase, tenantId, bookingId);
    if (!booking.assetIds.includes(assetId)) {
      throw new HttpError(400, `Asset ${assetId} is not linked to this booking.`);
    }

    // Check evidence locks
    const { data: existingEvents, error: evErr } = await supabase
      .from('booking_condition_events')
      .select('id, event_type, locked_at')
      .eq('booking_id', bookingId)
      .eq('asset_id', assetId)
      .eq('tenant_id', tenantId);
    if (evErr) throw evErr;

    const hasReturnEvent = (existingEvents || []).some((e) => e.event_type === 'return');
    const currentEvent = (existingEvents || []).find((e) => e.event_type === eventType);

    if (
      eventType === 'handover' &&
      (Boolean(currentEvent?.locked_at) ||
        isHandoverLocked({ bookingStatus: booking.status, hasReturnEvent }))
    ) {
      throw new HttpError(
        409,
        'Handover photos are locked because return has started or completed.',
      );
    }
    if (
      eventType === 'return' &&
      (Boolean(currentEvent?.locked_at) || isReturnLocked({ bookingStatus: booking.status }))
    ) {
      throw new HttpError(409, 'Return photos are locked because the booking is completed.');
    }

    // Retry-idempotency: if client passes an existing pending photo_id, re-issue signed URL for the exact same row/path
    if (requestedPhotoId) {
      const { data: existingPhoto, error: photoFetchErr } = await supabase
        .from('booking_condition_photos')
        .select('*')
        .eq('id', requestedPhotoId)
        .eq('booking_id', bookingId)
        .eq('asset_id', assetId)
        .eq('event_type', eventType)
        .eq('tenant_id', tenantId)
        .maybeSingle();

      if (photoFetchErr) throw photoFetchErr;
      if (existingPhoto) {
        if (existingPhoto.status === 'ready') {
          const [signed] = await signConditionPhotos(supabase, tenantId, [
            existingPhoto as PhotoRow,
          ]);
          res.json({
            alreadyConfirmed: true,
            photo: signed,
            storagePath: existingPhoto.storage_path,
            signedUrl: null,
            token: null,
          });
          return;
        }

        const { data: uploadData, error: uploadErr } = await supabase.storage
          .from(CONDITION_PHOTO_BUCKET)
          .createSignedUploadUrl(existingPhoto.storage_path, { upsert: true });

        if (uploadErr || !uploadData?.signedUrl) {
          throw new HttpError(500, 'Could not create signed upload URL. Please try again.');
        }

        res.json({
          photo: existingPhoto,
          storagePath: existingPhoto.storage_path,
          signedUrl: uploadData.signedUrl,
          token: uploadData.token,
        });
        return;
      }
    }

    // Enforce max-6 quota counting BOTH pending and ready rows
    const { count, error: countErr } = await supabase
      .from('booking_condition_photos')
      .select('id', { count: 'exact', head: true })
      .eq('booking_id', bookingId)
      .eq('asset_id', assetId)
      .eq('event_type', eventType)
      .eq('tenant_id', tenantId);

    if (countErr) throw countErr;
    if ((count ?? 0) >= CONDITION_PHOTO_MAX_PER_EVENT) {
      throw new HttpError(
        409,
        `Maximum of ${CONDITION_PHOTO_MAX_PER_EVENT} condition photos allowed per asset per ${eventType}.`,
      );
    }

    // Ensure parent condition event exists (shell created if photo arrives before checklist save)
    let eventId = currentEvent?.id;
    if (!eventId) {
      const nowIso = new Date().toISOString();
      const { data: createdEvent, error: createEvErr } = await supabase
        .from('booking_condition_events')
        .insert({
          tenant_id: tenantId,
          booking_id: bookingId,
          asset_id: assetId,
          event_type: eventType,
          recorded_at: nowIso,
          recorded_by: tenantId,
          checklist_snapshot: [],
          updated_at: nowIso,
        })
        .select('id')
        .single();

      if (createEvErr) throw createEvErr;
      eventId = createdEvent.id;

      // Starting return (even via photo upload) locks the handover event immediately
      if (eventType === 'return') {
        await supabase
          .from('booking_condition_events')
          .update({ locked_at: nowIso, updated_at: nowIso })
          .eq('booking_id', bookingId)
          .eq('asset_id', assetId)
          .eq('event_type', 'handover')
          .eq('tenant_id', tenantId)
          .is('locked_at', null);
      }
    }

    const photoId = requestedPhotoId || crypto.randomUUID();
    const storagePath = buildConditionPhotoPath(tenantId, bookingId, eventType, photoId, mimeType);
    const nowIso = new Date().toISOString();

    const { data: pendingRow, error: insertErr } = await supabase
      .from('booking_condition_photos')
      .insert({
        id: photoId,
        tenant_id: tenantId,
        booking_id: bookingId,
        asset_id: assetId,
        condition_event_id: eventId,
        event_type: eventType,
        storage_path: storagePath,
        mime_type: mimeType,
        file_size_bytes: 0,
        status: 'pending',
        caption,
        uploaded_by: tenantId,
        uploaded_at: nowIso,
        updated_at: nowIso,
      })
      .select()
      .single();

    if (insertErr) {
      if (insertErr.code === '23514') {
        throw new HttpError(
          409,
          `Maximum of ${CONDITION_PHOTO_MAX_PER_EVENT} condition photos allowed per asset per ${eventType}.`,
        );
      }
      throw insertErr;
    }

    const { data: uploadData, error: uploadErr } = await supabase.storage
      .from(CONDITION_PHOTO_BUCKET)
      .createSignedUploadUrl(storagePath, { upsert: true });

    if (uploadErr || !uploadData?.signedUrl) {
      await supabase
        .from('booking_condition_photos')
        .delete()
        .eq('id', photoId)
        .eq('tenant_id', tenantId);
      throw new HttpError(500, 'Could not create signed upload URL. Please try again.');
    }

    res.status(201).json({
      photo: pendingRow,
      storagePath,
      signedUrl: uploadData.signedUrl,
      token: uploadData.token,
    });
  },
);

export const confirmConditionPhoto = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const photoId = requireUuid(req.body?.photo_id, 'photo_id');
  const caption = req.body?.caption !== undefined ? sanitizeCaption(req.body.caption) : undefined;

  const supabase = getAdminClient();
  const booking = await loadBookingWithAssets(supabase, tenantId, bookingId);

  const { data: existing, error: fetchErr } = await supabase
    .from('booking_condition_photos')
    .select('*')
    .eq('id', photoId)
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Condition photo record not found.');

  // Idempotent confirmation: if already ready, just return fresh signed URL
  if (existing.status === 'ready') {
    const [signed] = await signConditionPhotos(supabase, tenantId, [existing as PhotoRow]);
    res.json({ photo: signed });
    return;
  }

  if (!isTenantOwnedConditionPhotoPath(existing.storage_path, tenantId)) {
    throw new HttpError(403, 'Photo path does not belong to this workspace.');
  }

  const { data: events, error: evErr } = await supabase
    .from('booking_condition_events')
    .select('event_type, locked_at')
    .eq('booking_id', bookingId)
    .eq('asset_id', existing.asset_id)
    .eq('tenant_id', tenantId);
  if (evErr) throw evErr;

  const hasReturnEvent = (events || []).some((e) => e.event_type === 'return');
  const currentEvent = (events || []).find((e) => e.event_type === existing.event_type);

  if (
    existing.event_type === 'handover' &&
    (Boolean(currentEvent?.locked_at) ||
      isHandoverLocked({ bookingStatus: booking.status, hasReturnEvent }))
  ) {
    throw new HttpError(409, 'Handover photos are locked because return has started or completed.');
  }
  if (
    existing.event_type === 'return' &&
    (Boolean(currentEvent?.locked_at) || isReturnLocked({ bookingStatus: booking.status }))
  ) {
    throw new HttpError(409, 'Return photos are locked because the booking is completed.');
  }

  const { folder, fileName } = splitFolderAndFile(existing.storage_path);
  const { data: files, error: listErr } = await supabase.storage
    .from(CONDITION_PHOTO_BUCKET)
    .list(folder, { limit: 100, search: fileName });

  if (listErr) {
    throw new HttpError(400, 'Unable to verify uploaded condition photo.');
  }

  const entry = (files || []).find((f) => f.name === fileName);
  if (!entry) {
    throw new HttpError(400, 'Uploaded photo file was not found in storage. Please retry upload.');
  }

  const metadata = (entry.metadata || {}) as { size?: number; mimetype?: string };
  const verifiedSize =
    typeof metadata.size === 'number' && metadata.size > 0
      ? metadata.size
      : Number(req.body?.file_size_bytes || 0);

  if (!Number.isFinite(verifiedSize) || verifiedSize <= 0) {
    throw new HttpError(400, 'Uploaded photo file appears empty.');
  }
  if (verifiedSize > CONDITION_PHOTO_MAX_BYTES) {
    throw new HttpError(400, 'Condition photo exceeds the maximum size of 5 MB.');
  }

  const verifiedMime =
    typeof metadata.mimetype === 'string' && metadata.mimetype
      ? metadata.mimetype.toLowerCase()
      : existing.mime_type;

  if (!CONDITION_PHOTO_ALLOWED_MIMES.has(verifiedMime)) {
    throw new HttpError(400, 'Only JPEG, PNG, or WebP images are supported.');
  }

  const nowIso = new Date().toISOString();
  const { data: updated, error: updateErr } = await supabase
    .from('booking_condition_photos')
    .update({
      status: 'ready',
      mime_type: verifiedMime,
      file_size_bytes: Math.round(verifiedSize),
      uploaded_at: nowIso,
      updated_at: nowIso,
      ...(caption !== undefined ? { caption } : {}),
    })
    .eq('id', photoId)
    .eq('tenant_id', tenantId)
    .select()
    .single();

  if (updateErr) throw updateErr;

  const [signed] = await signConditionPhotos(supabase, tenantId, [updated as PhotoRow]);
  res.json({ photo: signed });
});

export const deleteConditionPhoto = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const photoId = requireUuid(req.params.photoId, 'photo id');
  const supabase = getAdminClient();

  const booking = await loadBookingWithAssets(supabase, tenantId, bookingId);

  const { data: existing, error: fetchErr } = await supabase
    .from('booking_condition_photos')
    .select('*')
    .eq('id', photoId)
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Condition photo not found.');

  // Block deleting a photo linked to any damage_fee payment
  const { data: links, error: linkErr } = await supabase
    .from('condition_photo_payment_links')
    .select('payment_id')
    .eq('condition_photo_id', photoId)
    .eq('tenant_id', tenantId)
    .limit(1);

  if (linkErr) throw linkErr;
  if (links && links.length > 0) {
    throw new HttpError(409, 'Cannot delete a condition photo linked to a damage fee payment.');
  }

  // Enforce evidence locks on confirmed ('ready') photos (pending orphans stay cleanable)
  if (existing.status === 'ready') {
    const { data: events } = await supabase
      .from('booking_condition_events')
      .select('event_type, locked_at')
      .eq('booking_id', bookingId)
      .eq('asset_id', existing.asset_id)
      .eq('tenant_id', tenantId);

    const hasReturnEvent = (events || []).some((e) => e.event_type === 'return');
    const currentEvent = (events || []).find((e) => e.event_type === existing.event_type);

    if (
      existing.event_type === 'handover' &&
      (Boolean(currentEvent?.locked_at) ||
        isHandoverLocked({ bookingStatus: booking.status, hasReturnEvent }))
    ) {
      throw new HttpError(
        409,
        'Handover photos are locked and cannot be deleted after return starts.',
      );
    }
    if (
      existing.event_type === 'return' &&
      (Boolean(currentEvent?.locked_at) || isReturnLocked({ bookingStatus: booking.status }))
    ) {
      throw new HttpError(409, 'Return photos are locked and cannot be deleted after completion.');
    }
  }

  if (existing.storage_path && isTenantOwnedConditionPhotoPath(existing.storage_path, tenantId)) {
    await supabase.storage.from(CONDITION_PHOTO_BUCKET).remove([existing.storage_path]).catch(() => {});
  }

  const { error: delErr } = await supabase
    .from('booking_condition_photos')
    .delete()
    .eq('id', photoId)
    .eq('tenant_id', tenantId);

  if (delErr) {
    if (delErr.code === '23503') {
      throw new HttpError(409, 'Cannot delete a condition photo linked to a damage fee payment.');
    }
    throw delErr;
  }

  await recordAuditLog(supabase as never, {
    tenantId,
    actorUserId: tenantId,
    action: 'condition_photo_delete',
    resourceType: 'condition_photo',
    resourceId: photoId,
    metadata: { bookingId, assetId: existing.asset_id, eventType: existing.event_type },
  });

  res.json({ deleted: true, id: photoId });
});

export const linkConditionPhotosToPayment = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const tenantId = requireTenantId(req);
    const bookingId = requireUuid(req.params.id, 'booking id');
    const paymentId = requireUuid(req.params.paymentId, 'payment id');
    const rawIds = req.body?.photo_ids;

    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw new HttpError(400, 'photo_ids must be a non-empty array.');
    }
    const photoIds = Array.from(new Set(rawIds.map((id) => requireUuid(id, 'photo_id'))));

    const supabase = getAdminClient();
    await loadBookingWithAssets(supabase, tenantId, bookingId);

    const { data: payment, error: payErr } = await supabase
      .from('payments')
      .select('id, booking_id, kind')
      .eq('id', paymentId)
      .eq('booking_id', bookingId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (payErr) throw payErr;
    if (!payment) throw new HttpError(404, 'Payment entry not found.');
    if (payment.kind !== 'damage_fee') {
      throw new HttpError(400, 'Condition photos can only be linked to damage_fee entries.');
    }

    const { data: validPhotos, error: photoErr } = await supabase
      .from('booking_condition_photos')
      .select('id')
      .eq('booking_id', bookingId)
      .eq('tenant_id', tenantId)
      .eq('status', 'ready')
      .in('id', photoIds);

    if (photoErr) throw photoErr;
    if (!validPhotos || validPhotos.length !== photoIds.length) {
      throw new HttpError(400, 'One or more condition photos were not found for this booking.');
    }

    const rows = photoIds.map((photoId) => ({
      tenant_id: tenantId,
      payment_id: paymentId,
      condition_photo_id: photoId,
    }));

    const { error: upsertErr } = await supabase
      .from('condition_photo_payment_links')
      .upsert(rows, { onConflict: 'payment_id,condition_photo_id' });

    if (upsertErr) throw upsertErr;

    res.status(201).json({ paymentId, linkedPhotoIds: photoIds });
  },
);

export const getAssetConditionHistory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const assetId = requireUuid(req.params.id, 'asset id');
  const supabase = getAdminClient();

  const { data: asset, error: assetErr } = await supabase
    .from('assets')
    .select('id')
    .eq('id', assetId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (assetErr) throw assetErr;
  if (!asset) throw new HttpError(404, 'Asset not found.');

  const [eventsRes, photosRes] = await Promise.all([
    supabase
      .from('booking_condition_events')
      .select('*')
      .eq('asset_id', assetId)
      .eq('tenant_id', tenantId)
      .order('recorded_at', { ascending: false }),
    supabase
      .from('booking_condition_photos')
      .select('*')
      .eq('asset_id', assetId)
      .eq('tenant_id', tenantId)
      .eq('status', 'ready')
      .order('uploaded_at', { ascending: true }),
  ]);

  if (eventsRes.error) throw eventsRes.error;
  if (photosRes.error) throw photosRes.error;

  const photos = (photosRes.data || []) as PhotoRow[];
  const signedPhotos = await signConditionPhotos(supabase, tenantId, photos);

  if (signedPhotos.length > 0 && !req.isDemo) {
    await recordAuditLog(supabase as never, {
      tenantId,
      actorUserId: tenantId,
      action: 'condition_photo_view',
      resourceType: 'asset',
      resourceId: assetId,
      metadata: { count: signedPhotos.length },
    });
  }

  res.json({
    assetId,
    events: eventsRes.data || [],
    photos: signedPhotos,
  });
});

export const clearAssetQuarantineHandler = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const tenantId = requireTenantId(req);
    const assetId = requireUuid(req.params.id, 'asset id');
    const supabase = getAdminClient();

    const result = await clearAssetQuarantine(supabase, tenantId, assetId);
    const { data: updatedAsset, error: assetErr } = await supabase
      .from('assets')
      .select('*, categories(name)')
      .eq('id', assetId)
      .eq('tenant_id', tenantId)
      .maybeSingle();

    if (assetErr) throw assetErr;

    res.json({
      asset: updatedAsset,
      ...result,
    });
  },
);
