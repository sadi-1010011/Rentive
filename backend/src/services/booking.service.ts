import type { TypedSupabaseClient } from './supabase';
import { HttpError } from '../utils/httpError';
import {
  DEFAULT_TURNAROUND_BUFFER_MINUTES,
  calculateBillableDuration,
  formatShopRange,
  getShopDayBoundsUtc,
  resolveShopTimezone,
} from '../utils/bookingTime';
import { getActiveRentedAssetIds } from './assetStatus.service';

const DELIVERY_FEE = 50;
const INSURANCE_RATES: Record<string, number> = {
  Premium: 25,
  Basic: 10,
  None: 0,
};

export interface AuthoritativePricing {
  days: number;
  durationMinutes: number;
  durationHours: number;
  graceApplied: boolean;
  durationLabel: string;
  subtotal: number;
  discount: number;
  tax_amount: number;
  tax_rate: number;
  tax_name: string | null;
  total_amount: number;
}

export interface ConflictDetail {
  kind: 'booking' | 'maintenance' | 'status';
  assetId: string;
  assetName: string;
  bookingId?: string;
  bookingRef?: string;
  customerName?: string;
  maintenanceId?: string;
  description?: string;
  startAt?: string;
  endAt?: string;
  timezone?: string;
  message: string;
}

export interface TaxSnapshotOverride {
  taxEnabled: boolean;
  taxRate: number;
  taxName: string | null;
}

/**
 * Pure strict-interval overlap check (half-open [start, end) with optional turnaround buffer).
 * Back-to-back bookings (existingEnd === reqStart) are ALLOWED when turnaroundBufferMinutes === 0.
 */
export function hasDatetimeOverlap(
  existingStart: Date,
  existingEnd: Date,
  reqStart: Date,
  reqEnd: Date,
  turnaroundBufferMinutes: number = DEFAULT_TURNAROUND_BUFFER_MINUTES,
): boolean {
  const bufferMs = Math.max(0, turnaroundBufferMinutes) * 60_000;
  return (
    existingStart.getTime() < reqEnd.getTime() + bufferMs &&
    existingEnd.getTime() + bufferMs > reqStart.getTime()
  );
}

/**
 * Recomputes booking subtotal, discount, tax, and total_amount strictly from authoritative
 * DB asset rates and the tenant's configured billing/tax settings (or a booking's
 * original snapshotted tax settings when editing/extending an existing booking).
 * Uses integer-minute billable days: max(1, ceil((durationMinutes - 60) / 1440)).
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
  taxSnapshotOverride?: TaxSnapshotOverride,
  billableDaysOverride?: number | null,
): Promise<AuthoritativePricing> {
  const uniqueIds = Array.from(new Set(assetIds));
  const duration = calculateBillableDuration(start, end);
  const days =
    billableDaysOverride && billableDaysOverride >= 1
      ? Math.floor(billableDaysOverride)
      : duration.billableDays;

  if (uniqueIds.length === 0) {
    return {
      days,
      durationMinutes: duration.durationMinutes,
      durationHours: duration.durationHours,
      graceApplied: duration.graceApplied,
      durationLabel: duration.label,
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

  // Rentive rental prices are strictly GST-exclusive: tax is added on top of preTaxTotal.
  const preTaxTotal = Math.max(0, subtotal + deliveryFee + insuranceFee - discount);
  const taxEnabled = taxSnapshotOverride
    ? taxSnapshotOverride.taxEnabled
    : Boolean(profile?.tax_enabled);
  const rawTaxRate = taxSnapshotOverride ? taxSnapshotOverride.taxRate : Number(profile?.tax_rate ?? 0);
  const taxRate = taxEnabled ? Math.min(100, Math.max(0, rawTaxRate)) : 0;
  const taxName =
    taxEnabled && taxRate > 0
      ? (taxSnapshotOverride ? taxSnapshotOverride.taxName : profile?.tax_name) || 'GST'
      : null;
  const tax_amount = taxRate > 0 ? Math.round(((preTaxTotal * taxRate) / 100) * 100) / 100 : 0;
  const total_amount = Math.max(0, Math.round((preTaxTotal + tax_amount) * 100) / 100);

  return {
    days,
    durationMinutes: duration.durationMinutes,
    durationHours: duration.durationHours,
    graceApplied: duration.graceApplied,
    durationLabel: duration.label,
    subtotal,
    discount,
    tax_amount,
    tax_rate: taxRate,
    tax_name: taxName,
    total_amount,
  };
}

interface ConflictJoinRow {
  asset_id: string;
  bookings:
    | {
        id: string;
        start_date: string;
        end_date: string;
        pickup_at?: string | null;
        return_at?: string | null;
        booking_timezone?: string | null;
        status: string;
        tenant_id: string;
        customers?: { name: string } | Array<{ name: string }> | null;
      }
    | Array<{
        id: string;
        start_date: string;
        end_date: string;
        pickup_at?: string | null;
        return_at?: string | null;
        booking_timezone?: string | null;
        status: string;
        tenant_id: string;
        customers?: { name: string } | Array<{ name: string }> | null;
      }>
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

/**
 * Checks asset status, exact booking datetime overlap (buffer-ready), and
 * maintenance_logs scheduled/date-only blocks. Returns structured conflict list
 * so quote endpoints can preview conflicts without throwing.
 */
export async function checkBookingAssetsConflicts(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetIds: string[],
  reqStart: Date,
  reqEnd: Date,
  effectiveStatus: string,
  options?: {
    excludeBookingId?: string;
    shopTimezone?: string | null;
    turnaroundBufferMinutes?: number;
  },
): Promise<ConflictDetail[]> {
  if (assetIds.length === 0) return [];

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
    return [];
  }

  const conflicts: ConflictDetail[] = [];
  const assetById = new Map(ownedAssets.map((a) => [a.id, a]));
  const shopTz = resolveShopTimezone(options?.shopTimezone).timezone;
  const bufferMinutes = options?.turnaroundBufferMinutes ?? DEFAULT_TURNAROUND_BUFFER_MINUTES;

  for (const a of ownedAssets) {
    if (a.status === 'Archived') {
      conflicts.push({
        kind: 'status',
        assetId: a.id,
        assetName: a.name,
        message: `Asset "${a.name}" is archived and cannot be booked.`,
      });
    } else if (a.status === 'Maintenance') {
      conflicts.push({
        kind: 'status',
        assetId: a.id,
        assetName: a.name,
        message: `Asset "${a.name}" is currently under maintenance and cannot be booked.`,
      });
    }
  }

  let bookingQuery = supabase
    .from('booking_assets')
    .select(
      'asset_id, bookings!inner(id, start_date, end_date, pickup_at, return_at, booking_timezone, status, tenant_id, customers(name))',
    )
    .in('asset_id', uniqueIds)
    .eq('bookings.tenant_id', tenantId);

  if (options?.excludeBookingId) {
    bookingQuery = bookingQuery.neq('booking_id', options.excludeBookingId);
  }

  const [{ data: existingLinks, error: linkErr }, { data: maintRows, error: maintErr }] =
    await Promise.all([
      bookingQuery,
      supabase
        .from('maintenance_logs')
        .select('id, asset_id, date, scheduled_start_at, scheduled_end_at, description, status')
        .in('asset_id', uniqueIds)
        .neq('status', 'Completed'),
    ]);

  if (linkErr) throw linkErr;
  if (maintErr) throw maintErr;

  for (const link of (existingLinks || []) as ConflictJoinRow[]) {
    const b = getJoinedBooking(link.bookings);
    if (!b || ['Completed', 'Cancelled', 'Draft'].includes(b.status)) continue;

    const bStart = new Date(b.pickup_at || b.start_date);
    const bEnd = new Date(b.return_at || b.end_date);
    if (isNaN(bStart.getTime()) || isNaN(bEnd.getTime())) continue;

    if (hasDatetimeOverlap(bStart, bEnd, reqStart, reqEnd, bufferMinutes)) {
      const assetName = assetById.get(link.asset_id)?.name || 'Asset';
      const customerName = getJoinedBooking(b.customers ?? null)?.name?.trim() || 'Unknown customer';
      const bookingRef = `#${b.id.slice(0, 8).toUpperCase()}`;
      const displayTz = resolveShopTimezone(b.booking_timezone || shopTz).timezone;
      const rangeText = formatShopRange(bStart, bEnd, displayTz);
      conflicts.push({
        kind: 'booking',
        assetId: link.asset_id,
        assetName,
        bookingId: b.id,
        bookingRef,
        customerName,
        startAt: bStart.toISOString(),
        endAt: bEnd.toISOString(),
        timezone: displayTz,
        message: `Conflict: "${assetName}" is already booked by ${customerName} (${bookingRef}) from ${rangeText}.`,
      });
    }
  }

  for (const m of maintRows || []) {
    let mStart: Date;
    let mEnd: Date;
    if (m.scheduled_start_at && m.scheduled_end_at) {
      mStart = new Date(m.scheduled_start_at);
      mEnd = new Date(m.scheduled_end_at);
    } else if (m.date) {
      const bounds = getShopDayBoundsUtc(m.date, shopTz);
      mStart = bounds.startUtc;
      mEnd = bounds.endUtc;
    } else {
      continue;
    }

    if (isNaN(mStart.getTime()) || isNaN(mEnd.getTime())) continue;
    if (hasDatetimeOverlap(mStart, mEnd, reqStart, reqEnd, bufferMinutes)) {
      const assetName = assetById.get(m.asset_id)?.name || 'Asset';
      const rangeText = formatShopRange(mStart, mEnd, shopTz);
      const desc = m.description?.trim() ? ` (${m.description.trim()})` : '';
      conflicts.push({
        kind: 'maintenance',
        assetId: m.asset_id,
        assetName,
        maintenanceId: m.id,
        description: m.description ?? undefined,
        startAt: mStart.toISOString(),
        endAt: mEnd.toISOString(),
        timezone: shopTz,
        message: `Maintenance block: "${assetName}" is scheduled for maintenance${desc} from ${rangeText}.`,
      });
    }
  }

  return conflicts;
}

export async function validateBookingAssetsAvailability(
  supabase: TypedSupabaseClient,
  tenantId: string,
  assetIds: string[],
  reqStart: Date,
  reqEnd: Date,
  effectiveStatus: string,
  excludeBookingId?: string,
  shopTimezone?: string | null,
  turnaroundBufferMinutes?: number,
): Promise<void> {
  const conflicts = await checkBookingAssetsConflicts(
    supabase,
    tenantId,
    assetIds,
    reqStart,
    reqEnd,
    effectiveStatus,
    { excludeBookingId, shopTimezone, turnaroundBufferMinutes },
  );
  if (conflicts.length > 0) {
    throw new HttpError(409, conflicts.map((c) => c.message).join(' '));
  }
}

export interface LinkedAssetCheckRow {
  asset_id: string | null;
  asset: { id: string; name: string; status: string } | null;
}

/**
 * Pure helper validating that a booking's linked assets exist and are not archived
 * before handover ('Active' / 'Out for Delivery') or return ('Completed').
 */
export function evaluateBookingAssetsForTransition(
  linkedAssets: ReadonlyArray<LinkedAssetCheckRow>,
  targetStatus: string,
): { allowed: boolean; reason: string | null } {
  const isHandover = targetStatus === 'Active' || targetStatus === 'Out for Delivery';
  const isReturn = targetStatus === 'Completed';
  if (!isHandover && !isReturn) {
    return { allowed: true, reason: null };
  }

  const actionLabel = isHandover ? 'hand over this booking' : 'mark this booking returned';

  if (linkedAssets.length === 0 || linkedAssets.some((row) => !row.asset)) {
    return {
      allowed: false,
      reason: `Cannot ${actionLabel} because its linked asset has been deleted or is missing. Cancel the booking or reassign an available asset first.`,
    };
  }

  const archived = linkedAssets.find((row) => row.asset?.status === 'Archived');
  if (archived?.asset) {
    return {
      allowed: false,
      reason: `Cannot ${actionLabel} because asset "${archived.asset.name}" is archived. Restore the asset or reassign another unit first.`,
    };
  }

  return { allowed: true, reason: null };
}

/**
 * Belt-and-braces server guard ensuring handover and return cannot proceed
 * for orphaned bookings (deleted/missing assets) or archived assets.
 */
export async function verifyBookingAssetsForTransition(
  supabase: TypedSupabaseClient,
  tenantId: string,
  bookingId: string,
  targetStatus: string,
  overrideAssetIds?: string[],
): Promise<void> {
  if (!['Active', 'Out for Delivery', 'Completed'].includes(targetStatus)) {
    return;
  }

  let checkRows: LinkedAssetCheckRow[];

  if (overrideAssetIds !== undefined) {
    const uniqueIds = Array.from(new Set(overrideAssetIds));
    if (uniqueIds.length === 0) {
      checkRows = [];
    } else {
      const { data: assets, error } = await supabase
        .from('assets')
        .select('id, name, status')
        .in('id', uniqueIds)
        .eq('tenant_id', tenantId);
      if (error) throw error;
      const byId = new Map((assets || []).map((a) => [a.id, a]));
      checkRows = uniqueIds.map((aid) => ({
        asset_id: aid,
        asset: byId.get(aid) ?? null,
      }));
    }
  } else {
    const { data, error } = await supabase
      .from('booking_assets')
      .select('asset_id, assets(id, name, status, tenant_id)')
      .eq('booking_id', bookingId);
    if (error) throw error;

    checkRows = (data || []).map((row) => {
      const joined = getJoinedBooking(
        row.assets as
          | { id: string; name: string; status: string; tenant_id: string }
          | Array<{ id: string; name: string; status: string; tenant_id: string }>
          | null,
      );
      return {
        asset_id: row.asset_id,
        asset: joined && joined.tenant_id === tenantId ? joined : null,
      };
    });
  }

  const verdict = evaluateBookingAssetsForTransition(checkRows, targetStatus);
  if (!verdict.allowed) {
    throw new HttpError(409, verdict.reason || 'Booking assets are unavailable for this action.');
  }
}

export async function syncAssetsForBookingStatus(
  supabase: TypedSupabaseClient,
  tenantId: string,
  bookingId: string,
  status: string,
  pickupAtStr: string,
  actualHandoverAt?: string | null,
  bookingTimezone?: string | null,
): Promise<void> {
  const { data: linkedAssets, error: linkErr } = await supabase
    .from('booking_assets')
    .select('asset_id')
    .eq('booking_id', bookingId);

  if (linkErr) throw linkErr;

  const assetIds = (linkedAssets || []).map((la) => la.asset_id).filter(Boolean);
  if (assetIds.length === 0) return;

  const effectiveStart = new Date(pickupAtStr);
  const { endUtc: shopTodayEnd } = getShopDayBoundsUtc(new Date(), bookingTimezone);
  const nowIso = new Date().toISOString();

  if (
    (status === 'Active' || status === 'Out for Delivery') &&
    (Boolean(actualHandoverAt) || effectiveStart <= shopTodayEnd)
  ) {
    const { error } = await supabase
      .from('assets')
      .update({ status: 'Rented', updated_at: nowIso })
      .in('id', assetIds)
      .not('status', 'in', '("Maintenance","Archived")')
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
        .not('status', 'in', '("Maintenance","Archived")')
        .eq('tenant_id', tenantId);
      if (error) throw error;
    }
  }
}

export const REVENUE_COLLECTION_KINDS = new Set(['advance', 'balance', 'deposit_applied']);
export const SYSTEM_CHARGE_KINDS = new Set(['rent_charge', 'rent_credit']);

export function isRevenueCollectionKind(kind: string): boolean {
  return REVENUE_COLLECTION_KINDS.has(kind);
}

export interface LedgerEntryRow {
  id?: string;
  amount: number | string;
  kind: string;
  direction?: number | null;
  reversal_of?: string | null;
  paid_at?: string;
  method?: string;
  note?: string | null;
}

export interface PaymentSummary {
  rentCharged: number;
  lateFees: number;
  damageFees: number;
  extraFees: number;
  totalCharged: number;
  paymentsCollected: number;
  depositApplied: number;
  collected: number;
  amountDue: number;
  overpaid: number;
  depositHeld: number;
  depositRefunded: number;
  depositBalance: number;
}

export function emptyPaymentSummary(): PaymentSummary {
  return {
    rentCharged: 0,
    lateFees: 0,
    damageFees: 0,
    extraFees: 0,
    totalCharged: 0,
    paymentsCollected: 0,
    depositApplied: 0,
    collected: 0,
    amountDue: 0,
    overpaid: 0,
    depositHeld: 0,
    depositRefunded: 0,
    depositBalance: 0,
  };
}

function toPaise(value: number | string): number {
  const num = Number(value || 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100);
}

function fromPaise(paise: number): number {
  return paise / 100;
}

export function summarizePayments(rows: ReadonlyArray<LedgerEntryRow>): PaymentSummary {
  let rentChargedPaise = 0;
  let lateFeesPaise = 0;
  let damageFeesPaise = 0;
  let paymentsCollectedPaise = 0;
  let depositAppliedPaise = 0;
  let depositHeldPaise = 0;
  let depositRefundedPaise = 0;

  for (const row of rows) {
    const amtPaise = toPaise(row.amount);
    if (amtPaise <= 0) continue;
    const dir = row.direction === -1 ? -1 : 1;
    const signed = amtPaise * dir;

    switch (row.kind) {
      case 'rent_charge':
        rentChargedPaise += signed;
        break;
      case 'rent_credit':
        rentChargedPaise -= signed;
        break;
      case 'late_fee':
        lateFeesPaise += signed;
        break;
      case 'damage_fee':
        damageFeesPaise += signed;
        break;
      case 'advance':
      case 'balance':
        paymentsCollectedPaise += signed;
        break;
      case 'deposit_applied':
        depositAppliedPaise += signed;
        break;
      case 'deposit_hold':
        depositHeldPaise += signed;
        break;
      case 'deposit_refund':
        depositRefundedPaise += signed;
        break;
      default:
        break;
    }
  }

  const extraFeesPaise = lateFeesPaise + damageFeesPaise;
  const totalChargedPaise = rentChargedPaise + extraFeesPaise;
  const collectedPaise = paymentsCollectedPaise + depositAppliedPaise;
  const amountDuePaise = Math.max(0, totalChargedPaise - collectedPaise);
  const overpaidPaise = Math.max(0, collectedPaise - totalChargedPaise);
  const depositBalancePaise = Math.max(
    0,
    depositHeldPaise - depositRefundedPaise - depositAppliedPaise,
  );

  return {
    rentCharged: fromPaise(rentChargedPaise),
    lateFees: fromPaise(lateFeesPaise),
    damageFees: fromPaise(damageFeesPaise),
    extraFees: fromPaise(extraFeesPaise),
    totalCharged: fromPaise(totalChargedPaise),
    paymentsCollected: fromPaise(paymentsCollectedPaise),
    depositApplied: fromPaise(depositAppliedPaise),
    collected: fromPaise(collectedPaise),
    amountDue: fromPaise(amountDuePaise),
    overpaid: fromPaise(overpaidPaise),
    depositHeld: fromPaise(depositHeldPaise),
    depositRefunded: fromPaise(depositRefundedPaise),
    depositBalance: fromPaise(depositBalancePaise),
  };
}

export function validateLedgerEntry(
  summary: PaymentSummary,
  kind: string,
  amount: number,
): void {
  const amtPaise = toPaise(amount);
  if (amtPaise <= 0) {
    throw new HttpError(400, 'Payment amount must be a positive number.');
  }
  if (SYSTEM_CHARGE_KINDS.has(kind)) {
    throw new HttpError(400, `${kind} entries are system-managed and cannot be added manually.`);
  }
  const depositBalancePaise = toPaise(summary.depositBalance);
  const amountDuePaise = toPaise(summary.amountDue);

  if (kind === 'deposit_applied') {
    if (amtPaise > depositBalancePaise) {
      throw new HttpError(
        400,
        `Amount (${fromPaise(amtPaise)}) exceeds refundable deposit balance (${summary.depositBalance}).`,
      );
    }
    if (amtPaise > amountDuePaise) {
      throw new HttpError(
        400,
        `Amount (${fromPaise(amtPaise)}) exceeds current balance due (${summary.amountDue}).`,
      );
    }
  } else if (kind === 'deposit_refund') {
    if (amtPaise > depositBalancePaise) {
      throw new HttpError(
        400,
        `Amount (${fromPaise(amtPaise)}) exceeds refundable deposit balance (${summary.depositBalance}).`,
      );
    }
  }
}

export function validateLedgerReversal(
  allEntries: ReadonlyArray<LedgerEntryRow>,
  target: LedgerEntryRow,
): void {
  if ((target.direction ?? 1) !== 1) {
    throw new HttpError(400, 'Cannot reverse a reversal entry.');
  }
  if (SYSTEM_CHARGE_KINDS.has(target.kind)) {
    throw new HttpError(400, `System charge entries (${target.kind}) cannot be manually reversed.`);
  }
  if (target.id && allEntries.some((entry) => entry.reversal_of === target.id)) {
    throw new HttpError(409, 'This payment entry has already been reversed.');
  }
  if (target.kind === 'deposit_hold') {
    const summary = summarizePayments(allEntries);
    if (toPaise(summary.depositBalance) < toPaise(target.amount)) {
      throw new HttpError(
        400,
        `Cannot reverse deposit hold (${target.amount}): only ${summary.depositBalance} remains refundable.`,
      );
    }
  }
}

/**
 * Batch-loads payment rows for all given bookings in ONE query (zero N+1)
 * and attaches derived `ledger` summaries to each booking object.
 */
export async function attachLedgersToBookings<T extends { id: string }>(
  supabase: TypedSupabaseClient,
  tenantId: string,
  bookings: T[],
): Promise<Array<T & { ledger: PaymentSummary }>> {
  if (bookings.length === 0) return [];

  const bookingIds = bookings.map((b) => b.id);
  const { data: rows, error } = await supabase
    .from('payments')
    .select('booking_id, amount, kind, direction')
    .eq('tenant_id', tenantId)
    .in('booking_id', bookingIds);

  if (error) throw error;

  const grouped = new Map<string, LedgerEntryRow[]>();
  for (const row of rows || []) {
    const list = grouped.get(row.booking_id);
    if (list) list.push(row);
    else grouped.set(row.booking_id, [row]);
  }

  return bookings.map((booking) => ({
    ...booking,
    ledger: summarizePayments(grouped.get(booking.id) || []),
  }));
}

export async function getBookingLedger(
  supabase: TypedSupabaseClient,
  tenantId: string,
  bookingId: string,
): Promise<PaymentSummary> {
  const { data: rows, error } = await supabase
    .from('payments')
    .select('amount, kind, direction')
    .eq('tenant_id', tenantId)
    .eq('booking_id', bookingId);

  if (error) throw error;
  return summarizePayments(rows || []);
}
