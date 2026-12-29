import type { TypedSupabaseClient } from './supabase';
import { getActiveRentedAssetIds } from './assetStatus.service';
import { recordAuditLog } from './audit.service';
import {
  CONDITION_EVENT_NOTES_MAX_LENGTH,
  CONDITION_EVENT_TYPES,
  type ChecklistSnapshotItem,
  type ConditionEventType,
  summarizeChecklistFlags,
  validateChecklistSnapshot,
} from '../utils/conditionChecklists';
import { HttpError } from '../utils/httpError';
import { requireUuid } from '../utils/validation';

export interface ConditionEventInput {
  asset_id: string;
  checklist_snapshot: ChecklistSnapshotItem[];
  notes?: string | null;
  quarantine_on_missing?: boolean;
}

export interface NormalizedConditionInput {
  assetId: string;
  checklistSnapshot: ChecklistSnapshotItem[];
  notes: string | null;
  hasDamage: boolean;
  hasMissing: boolean;
  quarantineRequested: boolean;
  quarantineReason: string | null;
}

/**
 * Pure evidence-lock evaluators:
 * - Handover locks once a return event exists for that booking+asset OR booking is Completed/Cancelled.
 * - Return locks once booking is Completed/Cancelled.
 */
export function isHandoverLocked(params: {
  bookingStatus: string;
  hasReturnEvent: boolean;
}): boolean {
  if (params.bookingStatus === 'Completed' || params.bookingStatus === 'Cancelled') return true;
  return params.hasReturnEvent;
}

export function isReturnLocked(params: { bookingStatus: string }): boolean {
  return params.bookingStatus === 'Completed' || params.bookingStatus === 'Cancelled';
}

export function validateConditionEventType(raw: unknown): ConditionEventType {
  if (typeof raw !== 'string' || !(CONDITION_EVENT_TYPES as readonly string[]).includes(raw)) {
    throw new HttpError(400, 'event_type must be handover or return.');
  }
  return raw as ConditionEventType;
}

export function validateConditionInput(
  raw: unknown,
  allowedAssetIds: ReadonlySet<string>,
  eventType: ConditionEventType,
): NormalizedConditionInput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HttpError(400, 'Condition entry must be an object.');
  }
  const obj = raw as Record<string, unknown>;
  const assetId = requireUuid(obj.asset_id, 'asset_id');
  if (!allowedAssetIds.has(assetId)) {
    throw new HttpError(400, `Asset ${assetId} is not linked to this booking.`);
  }

  const checklistSnapshot = validateChecklistSnapshot(obj.checklist_snapshot);

  let notes: string | null = null;
  if (obj.notes !== undefined && obj.notes !== null && obj.notes !== '') {
    if (typeof obj.notes !== 'string') {
      throw new HttpError(400, 'Condition notes must be text.');
    }
    const trimmed = obj.notes.trim();
    if (trimmed.length > CONDITION_EVENT_NOTES_MAX_LENGTH) {
      throw new HttpError(
        400,
        `Condition notes cannot exceed ${CONDITION_EVENT_NOTES_MAX_LENGTH} characters.`,
      );
    }
    notes = trimmed || null;
  }

  const flags = summarizeChecklistFlags(checklistSnapshot);
  const quarantineOnMissing = Boolean(obj.quarantine_on_missing);
  const shouldQuarantine =
    eventType === 'return' && (flags.hasDamage || (flags.hasMissing && quarantineOnMissing));

  let quarantineReason: string | null = null;
  if (shouldQuarantine) {
    const parts: string[] = [];
    if (flags.damagedLabels.length > 0) {
      parts.push(`Damaged: ${flags.damagedLabels.join(', ')}`);
    }
    if (flags.missingLabels.length > 0 && quarantineOnMissing) {
      parts.push(`Missing: ${flags.missingLabels.join(', ')}`);
    }
    if (notes) {
      parts.push(notes);
    }
    quarantineReason = parts.join(' · ').slice(0, 500) || 'Return condition issue';
  }

  return {
    assetId,
    checklistSnapshot,
    notes,
    hasDamage: flags.hasDamage,
    hasMissing: flags.hasMissing,
    quarantineRequested: eventType === 'return' && quarantineOnMissing && flags.hasMissing,
    quarantineReason,
  };
}

/**
 * Ensures the booking belongs to the tenant and returns its status + linked asset IDs.
 */
export async function loadBookingWithAssets(
  supabase: TypedSupabaseClient,
  tenantId: string,
  bookingId: string,
): Promise<{ id: string; status: string; assetIds: string[] }> {
  const { data: booking, error } = await supabase
    .from('bookings')
    .select('id, status, booking_assets(asset_id)')
    .eq('id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!booking) throw new HttpError(404, 'Booking not found');

  const rawLinks = (booking as { booking_assets?: Array<{ asset_id: string }> }).booking_assets || [];
  const assetIds = Array.from(new Set(rawLinks.map((l) => l.asset_id).filter(Boolean)));
  return {
    id: booking.id,
    status: booking.status,
    assetIds,
  };
}

/**
 * Upserts a booking_condition_events row (per booking + asset + event_type)
 * while enforcing evidence locks.
 */
export async function upsertConditionEvent(
  supabase: TypedSupabaseClient,
  params: {
    tenantId: string;
    bookingId: string;
    bookingStatus: string;
    eventType: ConditionEventType;
    input: NormalizedConditionInput;
    lockNow?: boolean;
  },
): Promise<{
  id: string;
  tenant_id: string;
  booking_id: string;
  asset_id: string;
  event_type: string;
  recorded_at: string;
  recorded_by: string;
  notes: string | null;
  has_damage: boolean;
  has_missing: boolean;
  quarantine_requested: boolean;
  locked_at: string | null;
  checklist_snapshot: ChecklistSnapshotItem[];
}> {
  const { tenantId, bookingId, bookingStatus, eventType, input, lockNow } = params;

  const { data: existingEvents, error: fetchErr } = await supabase
    .from('booking_condition_events')
    .select('id, event_type, locked_at')
    .eq('booking_id', bookingId)
    .eq('asset_id', input.assetId)
    .eq('tenant_id', tenantId);

  if (fetchErr) throw fetchErr;

  const hasReturnEvent = (existingEvents || []).some((e) => e.event_type === 'return');
  const existingCurrent = (existingEvents || []).find((e) => e.event_type === eventType);

  if (eventType === 'handover' && (isHandoverLocked({ bookingStatus, hasReturnEvent }) || existingCurrent?.locked_at)) {
    throw new HttpError(409, 'Handover condition record is locked because return has started or completed.');
  }
  if (eventType === 'return' && (isReturnLocked({ bookingStatus }) || existingCurrent?.locked_at)) {
    throw new HttpError(409, 'Return condition record is locked because the booking is completed.');
  }

  const nowIso = new Date().toISOString();

  if (existingCurrent) {
    const { data: updated, error: updateErr } = await supabase
      .from('booking_condition_events')
      .update({
        checklist_snapshot: input.checklistSnapshot as never,
        notes: input.notes,
        has_damage: input.hasDamage,
        has_missing: input.hasMissing,
        quarantine_requested: input.quarantineRequested,
        recorded_at: nowIso,
        recorded_by: tenantId,
        updated_at: nowIso,
        ...(lockNow ? { locked_at: nowIso } : {}),
      })
      .eq('id', existingCurrent.id)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (updateErr) throw updateErr;

    // Starting a return locks the corresponding handover event for this booking+asset
    if (eventType === 'return') {
      await supabase
        .from('booking_condition_events')
        .update({ locked_at: nowIso, updated_at: nowIso })
        .eq('booking_id', bookingId)
        .eq('asset_id', input.assetId)
        .eq('event_type', 'handover')
        .eq('tenant_id', tenantId)
        .is('locked_at', null);
    }

    return updated as never;
  }

  const { data: inserted, error: insertErr } = await supabase
    .from('booking_condition_events')
    .insert({
      tenant_id: tenantId,
      booking_id: bookingId,
      asset_id: input.assetId,
      event_type: eventType,
      recorded_at: nowIso,
      recorded_by: tenantId,
      notes: input.notes,
      has_damage: input.hasDamage,
      has_missing: input.hasMissing,
      quarantine_requested: input.quarantineRequested,
      locked_at: lockNow ? nowIso : null,
      checklist_snapshot: input.checklistSnapshot as never,
      updated_at: nowIso,
    })
    .select()
    .single();

  if (insertErr) throw insertErr;

  if (eventType === 'return') {
    await supabase
      .from('booking_condition_events')
      .update({ locked_at: nowIso, updated_at: nowIso })
      .eq('booking_id', bookingId)
      .eq('asset_id', input.assetId)
      .eq('event_type', 'handover')
      .eq('tenant_id', tenantId)
      .is('locked_at', null);
  }

  return inserted as never;
}

/**
 * Quarantine Option A:
 * Sets asset status='Maintenance' + quarantine metadata AND auto-creates (or reuses)
 * a Pending maintenance_logs entry linked bidirectionally to the quarantine.
 */
export async function quarantineAssetForDamage(
  supabase: TypedSupabaseClient,
  params: {
    tenantId: string;
    assetId: string;
    bookingId: string;
    conditionEventId: string;
    reason: string;
  },
): Promise<{ maintenanceLogId: string; quarantinedAt: string }> {
  const { tenantId, assetId, bookingId, conditionEventId, reason } = params;
  const nowIso = new Date().toISOString();
  const todayDate = nowIso.slice(0, 10);
  const bookingRef = `#${bookingId.slice(0, 8).toUpperCase()}`;

  const { data: existingAsset, error: assetErr } = await supabase
    .from('assets')
    .select('id, status, quarantine_condition_event_id, quarantine_maintenance_log_id')
    .eq('id', assetId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (assetErr) throw assetErr;
  if (!existingAsset) throw new HttpError(404, 'Asset not found');

  let maintenanceLogId =
    existingAsset.quarantine_condition_event_id === conditionEventId &&
    existingAsset.quarantine_maintenance_log_id
      ? existingAsset.quarantine_maintenance_log_id
      : null;

  if (!maintenanceLogId) {
    const description = `Damage quarantine from return (${bookingRef}): ${reason}`.slice(0, 480);
    const { data: logRow, error: logErr } = await supabase
      .from('maintenance_logs')
      .insert({
        asset_id: assetId,
        description,
        date: todayDate,
        technician: null,
        cost: 0,
        status: 'Pending',
      })
      .select('id')
      .single();

    if (logErr) throw logErr;
    maintenanceLogId = logRow.id;
  }

  // Never downgrade an Archived asset back to Maintenance
  const nextStatus = existingAsset.status === 'Archived' ? 'Archived' : 'Maintenance';
  const { error: updErr } = await supabase
    .from('assets')
    .update({
      status: nextStatus,
      quarantined_at: nowIso,
      quarantine_reason: reason.slice(0, 500),
      quarantine_booking_id: bookingId,
      quarantine_condition_event_id: conditionEventId,
      quarantine_maintenance_log_id: maintenanceLogId,
      updated_at: nowIso,
    })
    .eq('id', assetId)
    .eq('tenant_id', tenantId);

  if (updErr) throw updErr;

  await recordAuditLog(supabase as never, {
    tenantId,
    actorUserId: tenantId,
    action: 'asset_quarantine',
    resourceType: 'asset',
    resourceId: assetId,
    metadata: { bookingId, conditionEventId, maintenanceLogId },
  });

  return { maintenanceLogId, quarantinedAt: nowIso };
}

/**
 * Clears quarantine metadata on an asset AND completes its linked maintenance log.
 * Restores asset status to Available (or Rented if active on another booking) unless
 * another unrelated Pending maintenance log still exists.
 */
export async function clearAssetQuarantine(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetId: string,
  excludeBookingId?: string,
): Promise<{
  status: string;
  quarantineCleared: boolean;
  remainingPendingLogs: number;
  completedMaintenanceLogId: string | null;
}> {
  const { data: asset, error: fetchErr } = await supabase
    .from('assets')
    .select('id, status, quarantined_at, quarantine_maintenance_log_id')
    .eq('id', assetId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!asset) throw new HttpError(404, 'Asset not found');

  const nowIso = new Date().toISOString();
  let completedMaintenanceLogId: string | null = null;

  if (asset.quarantine_maintenance_log_id) {
    const { data: updatedLog, error: logErr } = await supabase
      .from('maintenance_logs')
      .update({ status: 'Completed', updated_at: nowIso })
      .eq('id', asset.quarantine_maintenance_log_id)
      .eq('asset_id', assetId)
      .eq('status', 'Pending')
      .select('id')
      .maybeSingle();
    if (logErr) throw logErr;
    if (updatedLog) completedMaintenanceLogId = updatedLog.id;
  }

  const { data: remainingPending, error: pendErr } = await supabase
    .from('maintenance_logs')
    .select('id')
    .eq('asset_id', assetId)
    .eq('status', 'Pending');
  if (pendErr) throw pendErr;

  const remainingCount = (remainingPending || []).length;
  let nextStatus = asset.status;

  if (asset.status !== 'Archived' && remainingCount === 0) {
    const activeIds = await getActiveRentedAssetIds(supabase, tenantId, {
      assetIds: [assetId],
      ...(excludeBookingId ? { excludeBookingId } : {}),
    });
    nextStatus = activeIds.has(assetId) ? 'Rented' : 'Available';
  }

  const { error: updErr } = await supabase
    .from('assets')
    .update({
      status: nextStatus,
      quarantined_at: null,
      quarantine_reason: null,
      quarantine_booking_id: null,
      quarantine_condition_event_id: null,
      quarantine_maintenance_log_id: null,
      updated_at: nowIso,
    })
    .eq('id', assetId)
    .eq('tenant_id', tenantId);

  if (updErr) throw updErr;

  await recordAuditLog(supabase as never, {
    tenantId,
    actorUserId: tenantId,
    action: 'asset_quarantine_clear',
    resourceType: 'asset',
    resourceId: assetId,
    metadata: { completedMaintenanceLogId, nextStatus, remainingPendingLogs: remainingCount },
  });

  return {
    status: nextStatus,
    quarantineCleared: true,
    remainingPendingLogs: remainingCount,
    completedMaintenanceLogId,
  };
}

/**
 * Called when a maintenance log is marked Completed:
 * If it is the asset's linked quarantine_maintenance_log_id (or if no Pending logs remain),
 * clears all quarantine_* columns so the asset is never stuck in a quarantined state.
 */
export async function syncQuarantineOnMaintenanceComplete(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetId: string,
  completedLogId: string,
  remainingPendingCount: number,
): Promise<boolean> {
  const { data: asset, error: fetchErr } = await supabase
    .from('assets')
    .select('id, status, quarantined_at, quarantine_maintenance_log_id')
    .eq('id', assetId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!asset || !asset.quarantined_at) return false;

  const isLinkedLog = asset.quarantine_maintenance_log_id === completedLogId;
  if (!isLinkedLog && remainingPendingCount > 0) return false;

  const nowIso = new Date().toISOString();
  const { error: updErr } = await supabase
    .from('assets')
    .update({
      quarantined_at: null,
      quarantine_reason: null,
      quarantine_booking_id: null,
      quarantine_condition_event_id: null,
      quarantine_maintenance_log_id: null,
      updated_at: nowIso,
    })
    .eq('id', assetId)
    .eq('tenant_id', tenantId);

  if (updErr) throw updErr;

  await recordAuditLog(supabase as never, {
    tenantId,
    actorUserId: tenantId,
    action: 'asset_quarantine_clear',
    resourceType: 'asset',
    resourceId: assetId,
    metadata: { clearedByMaintenanceLogId: completedLogId, remainingPendingLogs: remainingPendingCount },
  });

  return true;
}

/**
 * Removes stale pending condition photos older than cutoffMs (orphan cleanup helper).
 */
export async function cleanupStalePendingConditionPhotos(
  supabase: TypedSupabaseClient,
  tenantId: string,
  cutoffMs = 24 * 60 * 60 * 1000,
): Promise<number> {
  const cutoffIso = new Date(Date.now() - cutoffMs).toISOString();
  const { data: staleRows, error } = await supabase
    .from('booking_condition_photos')
    .select('id, storage_path')
    .eq('tenant_id', tenantId)
    .eq('status', 'pending')
    .lt('created_at', cutoffIso);

  if (error || !staleRows || staleRows.length === 0) return 0;

  const paths = staleRows.map((r) => r.storage_path).filter(Boolean);
  if (paths.length > 0) {
    await supabase.storage.from('condition-photos').remove(paths).catch(() => {});
  }

  const ids = staleRows.map((r) => r.id);
  await supabase
    .from('booking_condition_photos')
    .delete()
    .eq('tenant_id', tenantId)
    .in('id', ids);

  return ids.length;
}
