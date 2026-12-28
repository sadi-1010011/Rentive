import type { TypedSupabaseClient } from './supabase';
import type { Database } from '../types/database.types';
import { getShopDayBoundsUtc } from '../utils/bookingTime';

type AssetRow = Database['public']['Tables']['assets']['Row'];

interface ActiveBookingJoinRow {
  asset_id: string;
  bookings:
    | {
        status: string;
        start_date: string;
        pickup_at?: string | null;
        booking_timezone?: string | null;
        actual_handover_at: string | null;
        tenant_id: string;
      }
    | Array<{
        status: string;
        start_date: string;
        pickup_at?: string | null;
        booking_timezone?: string | null;
        actual_handover_at: string | null;
        tenant_id: string;
      }>
    | null;
}

function getJoinedBooking<T>(relation: T | T[] | null): T | null {
  if (!relation) return null;
  return Array.isArray(relation) ? (relation[0] ?? null) : relation;
}

/**
 * Returns the set of asset IDs currently tied to an active booking whose start date is on or before today
 * OR that has already been handed over early (actual_handover_at is set).
 */
export async function getActiveRentedAssetIds(
  supabase: TypedSupabaseClient,
  tenantId: string,
  options?: { assetIds?: string[]; excludeBookingId?: string },
): Promise<Set<string>> {
  let query = supabase
    .from('booking_assets')
    .select(
      'asset_id, bookings!inner(status, start_date, pickup_at, booking_timezone, actual_handover_at, tenant_id)',
    )
    .in('bookings.status', ['Active', 'Out for Delivery'])
    .eq('bookings.tenant_id', tenantId);

  if (options?.assetIds && options.assetIds.length > 0) {
    query = query.in('asset_id', options.assetIds);
  }
  if (options?.excludeBookingId) {
    query = query.neq('booking_id', options.excludeBookingId);
  }

  const [{ data, error }, { data: profile }] = await Promise.all([
    query,
    supabase.from('profiles').select('timezone').eq('id', tenantId).maybeSingle(),
  ]);
  if (error) throw error;

  const activeIds = new Set<string>();
  const now = new Date();

  for (const row of (data || []) as ActiveBookingJoinRow[]) {
    const booking = getJoinedBooking(row.bookings);
    if (!booking) continue;
    const effectiveTz = booking.booking_timezone || profile?.timezone;
    const { endUtc: shopTodayEnd } = getShopDayBoundsUtc(now, effectiveTz);
    const effectivePickup = new Date(booking.pickup_at || booking.start_date);
    if (booking.actual_handover_at || effectivePickup <= shopTodayEnd) {
      activeIds.add(row.asset_id);
    }
  }

  return activeIds;
}

export interface BlockingBookingInfo {
  id: string;
  reference: string;
  status: string;
  customerName: string;
  startDate: string;
  endDate: string;
}

export interface BlockingMaintenanceInfo {
  id: string;
  description: string;
  status: string;
  date: string;
}

export interface AssetDeletionCheckResult {
  canDelete: boolean;
  blockingBookings: BlockingBookingInfo[];
  blockingMaintenance: BlockingMaintenanceInfo[];
  message: string | null;
}

interface AssetBookingRefJoinRow {
  asset_id: string;
  bookings:
    | {
        id: string;
        status: string;
        start_date: string;
        end_date: string;
        tenant_id: string;
        customers?: { name: string } | Array<{ name: string }> | null;
      }
    | Array<{
        id: string;
        status: string;
        start_date: string;
        end_date: string;
        tenant_id: string;
        customers?: { name: string } | Array<{ name: string }> | null;
      }>
    | null;
}

function formatBookingRef(id: string): string {
  return `#${id.slice(0, 8).toUpperCase()}`;
}

/**
 * Pure helper evaluating whether an asset can be permanently deleted
 * based on linked bookings and maintenance logs.
 * Blocks deletion when ANY non-cancelled booking or open maintenance ticket exists.
 */
export function evaluateAssetDeletionBlockers(params: {
  assetName: string;
  bookings: ReadonlyArray<{
    id: string;
    status: string;
    start_date: string;
    end_date: string;
    customerName?: string | null;
  }>;
  maintenanceLogs: ReadonlyArray<{
    id: string;
    description?: string | null;
    status?: string | null;
    date: string;
  }>;
}): AssetDeletionCheckResult {
  const seenBookingIds = new Set<string>();
  const blockingBookings: BlockingBookingInfo[] = [];

  for (const b of params.bookings) {
    if (!b || b.status === 'Cancelled' || seenBookingIds.has(b.id)) continue;
    seenBookingIds.add(b.id);
    blockingBookings.push({
      id: b.id,
      reference: formatBookingRef(b.id),
      status: b.status,
      customerName: b.customerName?.trim() || 'Unknown customer',
      startDate: b.start_date,
      endDate: b.end_date,
    });
  }

  const blockingMaintenance: BlockingMaintenanceInfo[] = [];
  for (const ml of params.maintenanceLogs) {
    if (!ml) continue;
    const status = ml.status?.trim() || 'Pending';
    if (status === 'Completed') continue;
    blockingMaintenance.push({
      id: ml.id,
      description: ml.description?.trim() || 'Maintenance ticket',
      status,
      date: ml.date,
    });
  }

  if (blockingBookings.length === 0 && blockingMaintenance.length === 0) {
    return { canDelete: true, blockingBookings: [], blockingMaintenance: [], message: null };
  }

  const reasons: string[] = [];

  if (blockingBookings.length === 1) {
    const b = blockingBookings[0];
    reasons.push(`booking ${b.reference} (${b.customerName}, ${b.status})`);
  } else if (blockingBookings.length > 1) {
    const first = blockingBookings[0];
    const second = blockingBookings[1];
    const extra =
      blockingBookings.length > 2 ? ` and ${blockingBookings.length - 2} more` : '';
    reasons.push(
      `${blockingBookings.length} non-cancelled bookings (${first.reference} — ${first.customerName}, ${first.status}; ${second.reference} — ${second.customerName}, ${second.status}${extra})`,
    );
  }

  if (blockingMaintenance.length === 1) {
    const m = blockingMaintenance[0];
    reasons.push(`open maintenance ticket "${m.description}" (${m.status})`);
  } else if (blockingMaintenance.length > 1) {
    const first = blockingMaintenance[0];
    reasons.push(
      `${blockingMaintenance.length} open maintenance tickets including "${first.description}" (${first.status})`,
    );
  }

  const message = `Cannot delete "${params.assetName}" because it is referenced by ${reasons.join(' and ')}. Archive it instead to preserve history.`;

  return {
    canDelete: false,
    blockingBookings,
    blockingMaintenance,
    message,
  };
}

/**
 * Checks the database for any non-cancelled bookings or open maintenance tickets
 * referencing the given asset within the tenant.
 */
export async function checkAssetDeletion(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetId: string,
  assetName: string,
): Promise<AssetDeletionCheckResult> {
  const [bookingLinksRes, maintenanceRes] = await Promise.all([
    supabase
      .from('booking_assets')
      .select('asset_id, bookings!inner(id, status, start_date, end_date, tenant_id, customers(name))')
      .eq('asset_id', assetId)
      .eq('bookings.tenant_id', tenantId)
      .neq('bookings.status', 'Cancelled'),
    supabase
      .from('maintenance_logs')
      .select('id, description, status, date')
      .eq('asset_id', assetId),
  ]);

  if (bookingLinksRes.error) throw bookingLinksRes.error;
  if (maintenanceRes.error) throw maintenanceRes.error;

  const bookings = ((bookingLinksRes.data || []) as AssetBookingRefJoinRow[])
    .map((row) => getJoinedBooking(row.bookings))
    .filter((b): b is NonNullable<typeof b> => Boolean(b))
    .map((b) => ({
      id: b.id,
      status: b.status,
      start_date: b.start_date,
      end_date: b.end_date,
      customerName: getJoinedBooking(b.customers ?? null)?.name ?? null,
    }));

  return evaluateAssetDeletionBlockers({
    assetName,
    bookings,
    maintenanceLogs: maintenanceRes.data || [],
  });
}

/**
 * Reconciles persisted asset statuses with live active bookings (preserving Maintenance and Archived statuses).
 */
export async function reconcileAssetStatuses<T extends AssetRow>(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assets: T[],
): Promise<T[]> {
  const activeAssetIds = await getActiveRentedAssetIds(supabase, tenantId);

  return assets.map((asset) => {
    if (asset.status === 'Maintenance' || asset.status === 'Archived') return asset;
    if (activeAssetIds.has(asset.id)) {
      return { ...asset, status: 'Rented' };
    }
    return asset;
  });
}
