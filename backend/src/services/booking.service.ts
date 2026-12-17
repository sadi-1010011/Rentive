import type { TypedSupabaseClient } from './supabase';
import { HttpError } from '../utils/httpError';
import { getEndOfToday } from '../utils/validation';
import { getActiveRentedAssetIds } from './assetStatus.service';

interface ConflictJoinRow {
  asset_id: string;
  bookings:
    | { id: string; start_date: string; end_date: string; status: string; tenant_id: string }
    | Array<{ id: string; start_date: string; end_date: string; status: string; tenant_id: string }>
    | null;
}

function getJoinedBooking<T>(relation: T | T[] | null): T | null {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
}

export async function verifyCustomerOwnership(
  supabase: TypedSupabaseClient,
  tenantId: string,
  customerId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from('customers')
    .select('id')
    .eq('id', customerId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new HttpError(400, 'Selected customer was not found');
  }
}

export async function validateBookingAssetsAvailability(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetIds: string[],
  reqStart: Date,
  reqEnd: Date,
  effectiveStatus: string,
  excludeBookingId?: string,
): Promise<void> {
  if (assetIds.length === 0) return;

  const uniqueIds = Array.from(new Set(assetIds));
  const { data: ownedAssets, error: ownedErr } = await supabase
    .from('assets')
    .select('id, name, status')
    .in('id', uniqueIds)
    .eq('tenant_id', tenantId);

  if (ownedErr) throw ownedErr;
  if (!ownedAssets || ownedAssets.length !== uniqueIds.length) {
    throw new HttpError(400, 'One or more selected assets were not found');
  }

  if (
    effectiveStatus === 'Draft' ||
    effectiveStatus === 'Completed' ||
    effectiveStatus === 'Cancelled'
  ) {
    return;
  }

  const maintenanceAsset = ownedAssets.find((a) => a.status === 'Maintenance');
  if (maintenanceAsset) {
    throw new HttpError(
      409,
      `Asset "${maintenanceAsset.name}" is currently under maintenance and cannot be booked.`,
    );
  }

  let query = supabase
    .from('booking_assets')
    .select('asset_id, bookings!inner(id, start_date, end_date, status, tenant_id)')
    .in('asset_id', uniqueIds)
    .eq('bookings.tenant_id', tenantId);

  if (excludeBookingId) {
    query = query.neq('booking_id', excludeBookingId);
  }

  const { data: existingLinks, error: linkErr } = await query;
  if (linkErr) throw linkErr;

  const conflictingAssetIds = new Set<string>();
  for (const link of (existingLinks || []) as ConflictJoinRow[]) {
    const b = getJoinedBooking(link.bookings);
    if (!b || ['Completed', 'Cancelled', 'Draft'].includes(b.status)) continue;
    const bStart = new Date(b.start_date);
    const bEnd = new Date(b.end_date);
    if (bStart <= reqEnd && bEnd >= reqStart) {
      conflictingAssetIds.add(link.asset_id);
    }
  }

  if (conflictingAssetIds.size > 0) {
    const names = ownedAssets
      .filter((a) => conflictingAssetIds.has(a.id))
      .map((a) => a.name)
      .join(', ');
    throw new HttpError(409, `Booking conflict: ${names} already booked for the selected dates.`);
  }
}

export async function syncAssetsForBookingStatus(
  supabase: TypedSupabaseClient,
  tenantId: string,
  bookingId: string,
  status: string,
  startDateStr: string,
): Promise<void> {
  const { data: linkedAssets, error: linkErr } = await supabase
    .from('booking_assets')
    .select('asset_id')
    .eq('booking_id', bookingId);

  if (linkErr) throw linkErr;

  const assetIds = (linkedAssets || []).map((la) => la.asset_id).filter(Boolean);
  if (assetIds.length === 0) return;

  const effectiveStart = new Date(startDateStr);
  const todayEnd = getEndOfToday();
  const nowIso = new Date().toISOString();

  if ((status === 'Active' || status === 'Out for Delivery') && effectiveStart <= todayEnd) {
    const { error } = await supabase
      .from('assets')
      .update({ status: 'Rented', updated_at: nowIso })
      .in('id', assetIds)
      .neq('status', 'Maintenance')
      .eq('tenant_id', tenantId);
    if (error) throw error;
    return;
  }

  if (status === 'Completed' || status === 'Cancelled') {
    const stillRentedIds = await getActiveRentedAssetIds(supabase, tenantId, {
      assetIds,
      excludeBookingId: bookingId,
    });
    const toReleaseIds = assetIds.filter((aid) => !stillRentedIds.has(aid));

    if (toReleaseIds.length > 0) {
      const { error } = await supabase
        .from('assets')
        .update({ status: 'Available', updated_at: nowIso })
        .in('id', toReleaseIds)
        .neq('status', 'Maintenance')
        .eq('tenant_id', tenantId);
      if (error) throw error;
    }
  }
}
