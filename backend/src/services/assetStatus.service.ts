import type { TypedSupabaseClient } from './supabase';
import type { Database } from '../types/database.types';
import { getEndOfToday } from '../utils/validation';

type AssetRow = Database['public']['Tables']['assets']['Row'];

interface ActiveBookingJoinRow {
  asset_id: string;
  bookings:
    | { status: string; start_date: string; tenant_id: string }
    | Array<{ status: string; start_date: string; tenant_id: string }>
    | null;
}

function getJoinedBooking<T>(relation: T | T[] | null): T | null {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
}

/**
 * Returns the set of asset IDs currently tied to an active booking whose start date is on or before today.
 */
export async function getActiveRentedAssetIds(
  supabase: TypedSupabaseClient,
  tenantId: string,
  options?: { assetIds?: string[]; excludeBookingId?: string },
): Promise<Set<string>> {
  let query = supabase
    .from('booking_assets')
    .select('asset_id, bookings!inner(status, start_date, tenant_id)')
    .in('bookings.status', ['Active', 'Out for Delivery'])
    .eq('bookings.tenant_id', tenantId);

  if (options?.assetIds && options.assetIds.length > 0) {
    query = query.in('asset_id', options.assetIds);
  }
  if (options?.excludeBookingId) {
    query = query.neq('booking_id', options.excludeBookingId);
  }

  const { data, error } = await query;
  if (error) throw error;

  const todayEnd = getEndOfToday();
  const activeIds = new Set<string>();

  for (const row of (data || []) as ActiveBookingJoinRow[]) {
    const booking = getJoinedBooking(row.bookings);
    if (!booking) continue;
    if (new Date(booking.start_date) <= todayEnd) {
      activeIds.add(row.asset_id);
    }
  }

  return activeIds;
}

/**
 * Reconciles persisted asset statuses with live active bookings (preserving Maintenance status).
 */
export async function reconcileAssetStatuses<T extends AssetRow>(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assets: T[],
): Promise<T[]> {
  const activeAssetIds = await getActiveRentedAssetIds(supabase, tenantId);

  return assets.map((asset) => {
    if (asset.status === 'Maintenance') return asset;
    if (activeAssetIds.has(asset.id)) {
      return { ...asset, status: 'Rented' };
    }
    return asset;
  });
}
