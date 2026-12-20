import type { TypedSupabaseClient } from './supabase';
import { HttpError } from '../utils/httpError';
import { getEndOfToday } from '../utils/validation';
import { getActiveRentedAssetIds } from './assetStatus.service';

const DELIVERY_FEE = 50;
const INSURANCE_RATES: Record<string, number> = {
  Premium: 25,
  Basic: 10,
  None: 0,
};

export interface AuthoritativePricing {
  days: number;
  subtotal: number;
  discount: number;
  tax_amount: number;
  tax_rate: number;
  tax_name: string | null;
  total_amount: number;
}

function getInclusiveRentalDays(start: Date, end: Date): number {
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const diffDays = Math.round((endDay.getTime() - startDay.getTime()) / (24 * 60 * 60 * 1000));
  return Math.max(1, diffDays + 1);
}

/**
 * Recomputes booking subtotal, discount, tax, and total_amount strictly from authoritative
 * DB asset rates and the tenant's configured billing/tax settings.
 */
export async function calculateAuthoritativeBookingTotals(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetIds: string[],
  start: Date,
  end: Date,
  deliveryType: string | null,
  insuranceType: string | null,
  discountType: string | null,
  discountValue: number | null,
): Promise<AuthoritativePricing> {
  const uniqueIds = Array.from(new Set(assetIds));
  const days = getInclusiveRentalDays(start, end);

  if (uniqueIds.length === 0) {
    return {
      days,
      subtotal: 0,
      discount: 0,
      tax_amount: 0,
      tax_rate: 0,
      tax_name: null,
      total_amount: 0,
    };
  }

  const [{ data: assets, error }, { data: profile }] = await Promise.all([
    supabase
      .from('assets')
      .select('id, daily_rate')
      .in('id', uniqueIds)
      .eq('tenant_id', tenantId),
    supabase
      .from('profiles')
      .select(
        'tax_enabled, tax_name, tax_rate, default_delivery_fee, insurance_basic_rate, insurance_premium_rate',
      )
      .eq('id', tenantId)
      .maybeSingle(),
  ]);

  if (error) throw error;
  if (!assets || assets.length !== uniqueIds.length) {
    throw new HttpError(400, 'One or more selected assets were not found');
  }

  const resolvedDeliveryFee = Number(profile?.default_delivery_fee ?? DELIVERY_FEE);
  const resolvedInsuranceRates: Record<string, number> = {
    Premium: Number(profile?.insurance_premium_rate ?? INSURANCE_RATES.Premium),
    Basic: Number(profile?.insurance_basic_rate ?? INSURANCE_RATES.Basic),
    None: 0,
  };

  const dailyRateSum = assets.reduce((sum, a) => sum + Number(a.daily_rate || 0), 0);
  const subtotal = Math.round(dailyRateSum * days * 100) / 100;
  const deliveryFee = deliveryType === 'Delivery' ? resolvedDeliveryFee : 0;
  const insurancePerDay = resolvedInsuranceRates[insuranceType || 'None'] ?? 0;
  const insuranceFee = insurancePerDay * days * assets.length;

  let discount = 0;
  const rawDiscVal = Number(discountValue || 0);
  if (Number.isFinite(rawDiscVal) && rawDiscVal > 0) {
    if (discountType === 'Percentage') {
      const clampedPct = Math.min(100, rawDiscVal);
      discount = Math.round(((subtotal * clampedPct) / 100) * 100) / 100;
    } else {
      discount = Math.min(subtotal, Math.round(rawDiscVal * 100) / 100);
    }
  }

  const preTaxTotal = Math.max(0, subtotal + deliveryFee + insuranceFee - discount);
  const taxEnabled = Boolean(profile?.tax_enabled);
  const taxRate = taxEnabled ? Math.min(100, Math.max(0, Number(profile?.tax_rate ?? 0))) : 0;
  const taxName = taxEnabled && taxRate > 0 ? profile?.tax_name || 'GST' : null;
  const tax_amount = taxRate > 0 ? Math.round(((preTaxTotal * taxRate) / 100) * 100) / 100 : 0;
  const total_amount = Math.max(0, Math.round((preTaxTotal + tax_amount) * 100) / 100);

  return { days, subtotal, discount, tax_amount, tax_rate: taxRate, tax_name: taxName, total_amount };
}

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

export interface PaymentSummary {
  rentPaid: number;
  depositHeld: number;
  depositRefunded: number;
  depositBalance: number;
  damageFees: number;
  lateFees: number;
  extraFees: number;
}

export function summarizePayments(
  rows: ReadonlyArray<{ amount: number | string; kind: string }>,
): PaymentSummary {
  let rentPaid = 0;
  let depositHeld = 0;
  let depositRefunded = 0;
  let damageFees = 0;
  let lateFees = 0;

  for (const row of rows) {
    const amt = Number(row.amount || 0);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    switch (row.kind) {
      case 'advance':
      case 'balance':
        rentPaid += amt;
        break;
      case 'deposit_hold':
        depositHeld += amt;
        break;
      case 'deposit_refund':
        depositRefunded += amt;
        break;
      case 'damage_fee':
        damageFees += amt;
        break;
      case 'late_fee':
        lateFees += amt;
        break;
      default:
        break;
    }
  }

  const round2 = (n: number) => Math.round(n * 100) / 100;
  const rRent = round2(rentPaid);
  const rHeld = round2(depositHeld);
  const rRefunded = round2(depositRefunded);
  const rDamage = round2(damageFees);
  const rLate = round2(lateFees);

  return {
    rentPaid: rRent,
    depositHeld: rHeld,
    depositRefunded: rRefunded,
    depositBalance: round2(Math.max(0, rHeld - rRefunded - rDamage)),
    damageFees: rDamage,
    lateFees: rLate,
    extraFees: round2(rDamage + rLate),
  };
}
