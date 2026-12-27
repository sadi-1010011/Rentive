import crypto from 'node:crypto';
import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import {
  attachLedgersToBookings,
  calculateAuthoritativeBookingTotals,
  getBookingLedger,
  summarizePayments,
  syncAssetsForBookingStatus,
  validateBookingAssetsAvailability,
  verifyBookingAssetsForTransition,
  verifyCustomerOwnership,
} from '../services/booking.service';
import type { Database, Json } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import { formatDate } from '../utils/format';
import { resolveGstState, resolveTaxType, validateCanonicalIndianState } from '../utils/gst';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import {
  optionalNonNegativeNumber,
  optionalString,
  parseValidDateRange,
  requireString,
  requireUuid,
  validateEnum,
} from '../utils/validation';

type BookingInsert = Database['public']['Tables']['bookings']['Insert'];
type BookingUpdate = Database['public']['Tables']['bookings']['Update'];

const BOOKING_STATUSES = [
  'Draft',
  'Upcoming',
  'Ready for Pickup',
  'Overdue Payment',
  'Out for Delivery',
  'Active',
  'Completed',
  'Cancelled',
] as const;

const MANUAL_PAYMENT_KINDS = [
  'advance',
  'balance',
  'deposit_hold',
  'deposit_refund',
  'deposit_applied',
  'damage_fee',
  'late_fee',
] as const;

function mapLedgerRpcError(error: { code?: string; message?: string }): HttpError {
  if (error.code === 'P0002') return new HttpError(404, error.message || 'Record not found');
  if (error.code === '23505') {
    return new HttpError(409, error.message || 'This payment entry has already been reversed.');
  }
  if (error.code === '22023' || error.code === '23514') {
    return new HttpError(400, error.message || 'Invalid ledger operation.');
  }
  return new HttpError(500, error.message || 'Ledger operation failed.');
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function isRpcMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    Boolean(error.message?.includes('Could not find the function'))
  );
}

function parseOptionalTimestamp(value: unknown, fieldName: string): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new HttpError(400, `Invalid ${fieldName} timestamp.`);
  }
  const parsed = new Date(value);
  if (isNaN(parsed.getTime())) {
    throw new HttpError(400, `Invalid ${fieldName} timestamp.`);
  }
  return parsed.toISOString();
}

export const getBookings = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 12);

  if (!pagination) {
    const { data, error } = await supabase
      .from('bookings')
      .select(
        '*, customers(name, email, phone, tier, avatar_url), booking_assets(asset_id, assets(id, name, sku, daily_rate, status))',
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    const withLedgers = await attachLedgersToBookings(supabase, tenantId, data || []);
    res.json(withLedgers);
    return;
  }

  let query = supabase
    .from('bookings')
    .select(
      '*, customers(name, email, phone, tier, avatar_url), booking_assets(asset_id, assets(id, name, sku, daily_rate, status))',
      { count: 'exact' },
    )
    .eq('tenant_id', tenantId);

  const customerId = optionalString(req.query.customer_id);
  if (customerId) {
    query = query.eq('customer_id', requireUuid(customerId, 'customer_id'));
  }

  const status = optionalString(req.query.status);
  if (status && status !== 'All') {
    query = query.eq('status', status);
  }

  const tab = optionalString(req.query.tab);
  if (tab === 'Drafts') {
    query = query.eq('status', 'Draft');
  } else if (tab === 'Completed') {
    query = query.in('status', ['Completed', 'Cancelled']);
  } else if (tab === 'Active') {
    query = query.in('status', ['Active', 'Out for Delivery']);
  } else if (tab === 'Upcoming') {
    query = query.in('status', ['Upcoming', 'Ready for Pickup', 'Overdue Payment']);
  }

  const search = sanitizeSearchQuery(req.query.search);
  if (search) {
    // Match customers belonging to this tenant whose name/email/phone matches search
    const { data: matchedCustomers } = await supabase
      .from('customers')
      .select('id')
      .eq('tenant_id', tenantId)
      .or(`name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`)
      .limit(100);

    const customerIds = (matchedCustomers || []).map((c) => c.id);
    if (customerIds.length > 0) {
      query = query.or(
        `notes.ilike.%${search}%,customer_id.in.(${customerIds.join(',')})`,
      );
    } else {
      query = query.ilike('notes', `%${search}%`);
    }
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(pagination.from, pagination.to);

  if (error) throw error;
  const withLedgers = await attachLedgersToBookings(supabase, tenantId, data || []);
  res.json(buildPaginatedResponse(withLedgers, count, pagination));
});

export const getBookingById = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('bookings')
    .select(
      '*, customers(name, email, phone, tier, avatar_url), booking_assets(asset_id, assets(*))',
    )
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Booking not found');
  const [withLedger] = await attachLedgersToBookings(supabase, tenantId, [data]);
  res.json(withLedger);
});

export const createBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const {
    customer_id,
    start_date,
    end_date,
    status,
    delivery_type,
    insurance_type,
    asset_ids,
    advance_paid,
    security_deposit,
    notes,
    payment_method,
    discount_type,
    discount_value,
    actual_handover_at,
    place_of_supply,
    customer_state,
  } = req.body;

  const validatedCustomerId = requireUuid(customer_id, 'customer_id');
  const validatedStart = requireString(start_date, 'start_date');
  const validatedEnd = requireString(end_date, 'end_date');
  const { start: reqStart, end: reqEnd } = parseValidDateRange(validatedStart, validatedEnd);

  const initialStatus =
    status !== undefined ? validateEnum(status, BOOKING_STATUSES, 'status') : 'Ready for Pickup';

  const supabase = getAdminClient();
  await verifyCustomerOwnership(supabase, tenantId, validatedCustomerId);

  const explicitPlaceOfSupply =
    place_of_supply !== undefined
      ? validateCanonicalIndianState(place_of_supply, 'place_of_supply')
      : null;
  const explicitCustomerState =
    customer_state !== undefined
      ? validateCanonicalIndianState(customer_state, 'customer_state')
      : null;

  // Always snapshot shop identity (name, address, state, GSTIN), customer state,
  // place of supply, tax type, and tax mode at creation so later shop-settings
  // changes never mutate old invoices.
  const { data: shopProfile } = await supabase
    .from('profiles')
    .select('business_name, business_address, business_state, tax_id')
    .eq('id', tenantId)
    .maybeSingle();
  const shopGstState = resolveGstState(shopProfile?.business_state, shopProfile?.tax_id);
  const resolvedShopState = shopGstState?.name ?? null;
  const resolvedShopGstin = optionalString(shopProfile?.tax_id) ?? null;
  const resolvedShopName = optionalString(shopProfile?.business_name) ?? null;
  const resolvedShopAddress = optionalString(shopProfile?.business_address) ?? null;
  const resolvedPlaceOfSupply = explicitPlaceOfSupply ?? explicitCustomerState ?? resolvedShopState;
  const resolvedCustomerState = explicitCustomerState ?? explicitPlaceOfSupply ?? resolvedShopState;

  const targetAssetIds: string[] = Array.isArray(asset_ids)
    ? Array.from(new Set(asset_ids.map((aid) => requireUuid(aid, 'asset_id'))))
    : [];

  await validateBookingAssetsAvailability(
    supabase,
    tenantId,
    targetAssetIds,
    reqStart,
    reqEnd,
    initialStatus,
  );

  const resolvedDeliveryType = optionalString(delivery_type) ?? null;
  const resolvedInsuranceType = optionalString(insurance_type) ?? null;
  const resolvedDiscountType = optionalString(discount_type) ?? null;
  const resolvedDiscountValue = optionalNonNegativeNumber(discount_value, 'discount_value') ?? null;

  // Authoritative server-side price recalculation (ignores client-sent total_amount/subtotal/discount)
  const pricing = await calculateAuthoritativeBookingTotals(
    supabase,
    tenantId,
    targetAssetIds,
    reqStart,
    reqEnd,
    resolvedDeliveryType,
    resolvedInsuranceType,
    resolvedDiscountType,
    resolvedDiscountValue,
  );

  const initialAdvance = optionalNonNegativeNumber(advance_paid, 'advance_paid') ?? 0;
  const initialDeposit = optionalNonNegativeNumber(security_deposit, 'security_deposit') ?? 0;
  const resolvedPaymentMethod = optionalString(payment_method) ?? null;
  const validatedHandoverAt = parseOptionalTimestamp(actual_handover_at, 'actual_handover_at');
  const resolvedHandoverAt =
    initialStatus === 'Active' || initialStatus === 'Out for Delivery'
      ? (validatedHandoverAt ?? new Date().toISOString())
      : (validatedHandoverAt ?? null);

  if (initialStatus === 'Active' || initialStatus === 'Out for Delivery') {
    await verifyBookingAssetsForTransition(
      supabase,
      tenantId,
      'new-booking',
      initialStatus,
      targetAssetIds,
    );
  }

  const resolvedTaxType = resolveTaxType({
    taxAmount: pricing.tax_amount,
    taxName: pricing.tax_name,
    shopState: resolvedShopState,
    placeOfSupply: resolvedPlaceOfSupply,
  });

  const newBooking: BookingInsert = {
    tenant_id: tenantId,
    customer_id: validatedCustomerId,
    start_date: validatedStart,
    end_date: validatedEnd,
    status: initialStatus,
    total_amount: pricing.total_amount,
    delivery_type: resolvedDeliveryType,
    insurance_type: resolvedInsuranceType,
    subtotal: pricing.subtotal,
    discount: pricing.discount,
    tax_amount: pricing.tax_amount,
    tax_rate: pricing.tax_rate,
    tax_name: pricing.tax_name,
    advance_paid: initialAdvance || null,
    security_deposit: initialDeposit || null,
    notes: optionalString(notes) ?? null,
    payment_method: resolvedPaymentMethod,
    discount_type: resolvedDiscountType,
    discount_value: resolvedDiscountValue,
    actual_handover_at: resolvedHandoverAt,
    place_of_supply: resolvedPlaceOfSupply,
    tax_type: resolvedTaxType,
    shop_state: resolvedShopState,
    shop_gstin: resolvedShopGstin,
    shop_name: resolvedShopName,
    shop_address: resolvedShopAddress,
    customer_state: resolvedCustomerState,
    tax_mode: 'exclusive',
  };

  const initialLedger: Array<{
    kind: string;
    amount: number;
    method: string;
    note: string;
  }> = [];

  if (initialStatus !== 'Draft' && pricing.total_amount > 0) {
    initialLedger.push({
      kind: 'rent_charge',
      amount: pricing.total_amount,
      method: 'System',
      note: 'Rental charge recorded at booking creation',
    });
  }
  if (initialAdvance > 0) {
    initialLedger.push({
      kind: 'advance',
      amount: initialAdvance,
      method: resolvedPaymentMethod || 'Cash',
      note: 'Initial advance recorded at booking creation',
    });
  }
  if (initialDeposit > 0) {
    initialLedger.push({
      kind: 'deposit_hold',
      amount: initialDeposit,
      method: resolvedPaymentMethod || 'Cash',
      note: 'Security deposit held at booking creation',
    });
  }

  // Atomic Postgres RPC persists booking + assets + initial ledger rows in one transaction
  const { data: rpcBooking, error: rpcError } = await supabase.rpc('create_booking_atomic', {
    p_booking: newBooking as unknown as Json,
    p_asset_ids: targetAssetIds,
    p_initial_ledger: initialLedger as unknown as Json,
  });

  if (rpcError || !rpcBooking) {
    if (isRpcMissingError(rpcError)) {
      throw new HttpError(
        500,
        'Database migration 20261222_ledger_single_source_of_truth.sql must be applied before creating bookings.',
      );
    }
    throw rpcError || new HttpError(500, 'Failed to create booking.');
  }

  const booking = rpcBooking;

  if (newBooking.status !== 'Draft') {
    try {
      await supabase.from('notifications').insert({
        tenant_id: tenantId,
        title: 'New Booking Created',
        message: `Booking scheduled from ${formatDate(validatedStart)} to ${formatDate(validatedEnd)}.`,
        type: 'success',
        link: '/bookings',
        is_read: false,
      });
    } catch {
      // Non-fatal if notifications insert fails
    }
  }

  const ledger = await getBookingLedger(supabase, tenantId, booking.id);
  res.status(201).json({ ...booking, ledger });
});

export const updateBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'booking id');
  const {
    customer_id,
    asset_ids,
    start_date,
    end_date,
    status,
    delivery_type,
    insurance_type,
    notes,
    payment_method,
    discount_type,
    discount_value,
    cancellation_reason,
    actual_handover_at,
    actual_return_at,
    confirm_early_handover,
    place_of_supply,
    customer_state,
  } = req.body;

  // Reject direct mutations to legacy total fields when explicitly sent in the body
  const hasAdvancePaid = Object.prototype.hasOwnProperty.call(req.body || {}, 'advance_paid');
  const hasSecurityDeposit = Object.prototype.hasOwnProperty.call(
    req.body || {},
    'security_deposit',
  );
  if (hasAdvancePaid || hasSecurityDeposit) {
    throw new HttpError(
      400,
      'advance_paid and security_deposit cannot be updated via PUT /bookings/:id. Record payments and deposits using POST /api/bookings/:id/payments.',
    );
  }

  const supabase = getAdminClient();

  const { data: existingBooking, error: existingErr } = await supabase
    .from('bookings')
    .select(
      'id, status, start_date, end_date, notes, delivery_type, insurance_type, discount_type, discount_value, total_amount, tax_amount, tax_rate, tax_name, place_of_supply, tax_type, shop_state, customer_state, tax_mode, actual_handover_at, actual_return_at',
    )
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (existingErr) throw existingErr;
  if (!existingBooking) throw new HttpError(404, 'Booking not found');

  const updates: BookingUpdate = {
    updated_at: new Date().toISOString(),
  };

  if (customer_id !== undefined) {
    const validatedCustomerId = requireUuid(customer_id, 'customer_id');
    await verifyCustomerOwnership(supabase, tenantId, validatedCustomerId);
    updates.customer_id = validatedCustomerId;
  }
  if (start_date !== undefined) updates.start_date = requireString(start_date, 'start_date');
  if (end_date !== undefined) updates.end_date = requireString(end_date, 'end_date');
  if (status !== undefined) updates.status = validateEnum(status, BOOKING_STATUSES, 'status');
  if (delivery_type !== undefined) updates.delivery_type = optionalString(delivery_type) ?? null;
  if (insurance_type !== undefined) updates.insurance_type = optionalString(insurance_type) ?? null;
  if (payment_method !== undefined) updates.payment_method = optionalString(payment_method) ?? null;
  if (discount_type !== undefined) updates.discount_type = optionalString(discount_type) ?? null;
  if (discount_value !== undefined) {
    updates.discount_value = optionalNonNegativeNumber(discount_value, 'discount_value') ?? null;
  }
  // Only Draft bookings may change place_of_supply / customer_state before invoicing.
  // Confirmed bookings keep their immutable GST snapshot (tax_type, shop_state, customer_state, place_of_supply, tax_mode).
  if (existingBooking.status === 'Draft') {
    const posChanged = place_of_supply !== undefined;
    const custStateChanged = customer_state !== undefined;
    if (posChanged) {
      updates.place_of_supply = validateCanonicalIndianState(place_of_supply, 'place_of_supply');
    }
    if (custStateChanged) {
      updates.customer_state = validateCanonicalIndianState(customer_state, 'customer_state');
    } else if (posChanged) {
      updates.customer_state = updates.place_of_supply ?? null;
    }
    if (posChanged || custStateChanged) {
      const nextPos = updates.place_of_supply ?? existingBooking.place_of_supply;
      updates.tax_type = resolveTaxType({
        taxAmount: Number(existingBooking.tax_amount ?? 0),
        taxName: existingBooking.tax_name,
        shopState: existingBooking.shop_state,
        placeOfSupply: nextPos,
      });
    }
  }

  if (notes !== undefined || cancellation_reason) {
    const baseNotes = notes !== undefined ? notes : existingBooking.notes;
    updates.notes = cancellation_reason
      ? baseNotes
        ? `${baseNotes}\nCancellation Reason: ${cancellation_reason}`
        : `Cancellation Reason: ${cancellation_reason}`
      : baseNotes;
  }

  const effectiveStatus = updates.status ?? existingBooking.status;
  const effectiveStartStr = updates.start_date ?? existingBooking.start_date;
  const effectiveEndStr = updates.end_date ?? existingBooking.end_date;
  const { start: effectiveStart, end: effectiveEnd } = parseValidDateRange(
    effectiveStartStr,
    effectiveEndStr,
  );

  const validatedHandoverAt = parseOptionalTimestamp(actual_handover_at, 'actual_handover_at');
  const validatedReturnAt = parseOptionalTimestamp(actual_return_at, 'actual_return_at');
  if (validatedHandoverAt !== undefined) updates.actual_handover_at = validatedHandoverAt;
  if (validatedReturnAt !== undefined) updates.actual_return_at = validatedReturnAt;

  if (updates.status && updates.status !== existingBooking.status) {
    const isHandoverTarget = updates.status === 'Active' || updates.status === 'Out for Delivery';

    if (isHandoverTarget && effectiveStart.getTime() > Date.now() && confirm_early_handover !== true) {
      throw new HttpError(
        409,
        'This booking is scheduled to start later. Confirm early handover to proceed.',
      );
    }

    const isPostHandoverCancel =
      updates.status === 'Cancelled' &&
      existingBooking.status !== 'Cancelled' &&
      (Boolean(existingBooking.actual_handover_at) ||
        ['Active', 'Out for Delivery'].includes(existingBooking.status));
    if (isPostHandoverCancel && req.body?.confirm_post_handover_cancel !== true) {
      throw new HttpError(
        409,
        'This booking has already been handed over. Complete a return first or confirm post-handover cancellation.',
      );
    }

    if (isHandoverTarget && updates.actual_handover_at === undefined) {
      updates.actual_handover_at = existingBooking.actual_handover_at ?? new Date().toISOString();
    }

    if (
      updates.status === 'Completed' &&
      !['Active', 'Out for Delivery'].includes(existingBooking.status)
    ) {
      throw new HttpError(
        400,
        'Booking must be handed over (Active or Out for Delivery) before it can be marked Completed.',
      );
    }

    if (updates.status === 'Completed' && updates.actual_return_at === undefined) {
      updates.actual_return_at = existingBooking.actual_return_at ?? new Date().toISOString();
    }

    if (['Active', 'Out for Delivery', 'Completed'].includes(updates.status)) {
      await verifyBookingAssetsForTransition(
        supabase,
        tenantId,
        id,
        updates.status,
        Array.isArray(asset_ids)
          ? Array.from(new Set(asset_ids.map((aid) => requireUuid(aid, 'asset_id'))))
          : undefined,
      );
    }
  }

  const replaceAssets = Array.isArray(asset_ids);
  const pricingFieldsChanged =
    replaceAssets ||
    start_date !== undefined ||
    end_date !== undefined ||
    delivery_type !== undefined ||
    insurance_type !== undefined ||
    discount_type !== undefined ||
    discount_value !== undefined;

  const shouldRevalidateAssets =
    replaceAssets ||
    start_date !== undefined ||
    end_date !== undefined ||
    (existingBooking.status === 'Draft' && effectiveStatus !== 'Draft');

  let targetAssetIds: string[] = replaceAssets
    ? Array.from(new Set(asset_ids.map((aid) => requireUuid(aid, 'asset_id'))))
    : [];

  if ((shouldRevalidateAssets || pricingFieldsChanged) && !replaceAssets) {
    const { data: currentLinks, error: linksErr } = await supabase
      .from('booking_assets')
      .select('asset_id')
      .eq('booking_id', id);
    if (linksErr) throw linksErr;
    targetAssetIds = (currentLinks || []).map((l) => l.asset_id).filter(Boolean);
  }

  if (shouldRevalidateAssets && !['Draft', 'Completed', 'Cancelled'].includes(effectiveStatus)) {
    await validateBookingAssetsAvailability(
      supabase,
      tenantId,
      targetAssetIds,
      effectiveStart,
      effectiveEnd,
      effectiveStatus,
      id,
    );
  }

  // Authoritative server-side recalculation whenever pricing inputs change.
  // Preserve snapshotted tax rate/name/type for already-confirmed bookings so
  // later shop settings changes never rewrite historical tax regimes or rates.
  let nextAuthoritativeTotal = Number(existingBooking.total_amount ?? 0);
  if (pricingFieldsChanged && targetAssetIds.length > 0) {
    const isAlreadyConfirmed = existingBooking.status !== 'Draft';
    const existingTaxRate = Number(existingBooking.tax_rate ?? 0);
    const pricing = await calculateAuthoritativeBookingTotals(
      supabase,
      tenantId,
      targetAssetIds,
      effectiveStart,
      effectiveEnd,
      updates.delivery_type !== undefined ? updates.delivery_type : existingBooking.delivery_type,
      updates.insurance_type !== undefined
        ? updates.insurance_type
        : existingBooking.insurance_type,
      updates.discount_type !== undefined ? updates.discount_type : existingBooking.discount_type,
      updates.discount_value !== undefined
        ? updates.discount_value
        : existingBooking.discount_value,
      isAlreadyConfirmed
        ? {
            taxEnabled: existingTaxRate > 0,
            taxRate: existingTaxRate,
            taxName: existingBooking.tax_name,
          }
        : undefined,
    );
    updates.subtotal = pricing.subtotal;
    updates.discount = pricing.discount;
    updates.tax_amount = pricing.tax_amount;
    updates.tax_rate = pricing.tax_rate;
    updates.tax_name = pricing.tax_name;
    updates.total_amount = pricing.total_amount;
    nextAuthoritativeTotal = pricing.total_amount;

    if (!isAlreadyConfirmed) {
      updates.tax_type = resolveTaxType({
        taxAmount: pricing.tax_amount,
        taxName: pricing.tax_name,
        shopState: existingBooking.shop_state,
        placeOfSupply:
          updates.place_of_supply !== undefined
            ? updates.place_of_supply
            : existingBooking.place_of_supply,
      });
    }
  }

  // Compute lifecycle ledger delta entries inside the same atomic update
  const currentLedger = await getBookingLedger(supabase, tenantId, id);
  const ledgerEntries: Array<{ kind: string; amount: number; method: string; note: string }> = [];

  const wasDraft = existingBooking.status === 'Draft';
  const isNowCancelled = effectiveStatus === 'Cancelled';
  const isNowConfirmed = effectiveStatus !== 'Draft' && effectiveStatus !== 'Cancelled';

  if (wasDraft && isNowConfirmed) {
    const chargeAmt = roundMoney(nextAuthoritativeTotal);
    if (chargeAmt > 0) {
      ledgerEntries.push({
        kind: 'rent_charge',
        amount: chargeAmt,
        method: 'System',
        note: 'Rental charge on booking confirmation',
      });
    }
  } else if (isNowCancelled && existingBooking.status !== 'Cancelled') {
    const cancelledBeforeHandover =
      !existingBooking.actual_handover_at &&
      !['Active', 'Out for Delivery'].includes(existingBooking.status);
    if (cancelledBeforeHandover && currentLedger.rentCharged > 0) {
      ledgerEntries.push({
        kind: 'rent_credit',
        amount: currentLedger.rentCharged,
        method: 'System',
        note: 'Booking cancelled before handover — rental charge reversed',
      });
    }
  } else if (!wasDraft && isNowConfirmed && pricingFieldsChanged) {
    const delta = roundMoney(nextAuthoritativeTotal - currentLedger.rentCharged);
    if (delta > 0) {
      ledgerEntries.push({
        kind: 'rent_charge',
        amount: delta,
        method: 'System',
        note: 'Rental charge updated',
      });
    } else if (delta < 0) {
      ledgerEntries.push({
        kind: 'rent_credit',
        amount: Math.abs(delta),
        method: 'System',
        note: 'Rental pricing adjustment credit',
      });
    }
  }

  const { data: rpcUpdated, error: rpcError } = await supabase.rpc('update_booking_atomic', {
    p_booking_id: id,
    p_tenant_id: tenantId,
    p_updates: updates as unknown as Json,
    p_replace_assets: replaceAssets,
    p_asset_ids: targetAssetIds,
    p_ledger_entries: ledgerEntries as unknown as Json,
  });

  if (rpcError || !rpcUpdated) {
    if (isRpcMissingError(rpcError)) {
      throw new HttpError(
        500,
        'Database migration 20261222_ledger_single_source_of_truth.sql must be applied before updating bookings.',
      );
    }
    throw rpcError || new HttpError(500, 'Failed to update booking.');
  }

  const data = rpcUpdated;

  if (updates.status) {
    await syncAssetsForBookingStatus(
      supabase,
      tenantId,
      id,
      updates.status,
      effectiveStartStr,
      updates.actual_handover_at ?? existingBooking.actual_handover_at,
    );
  }

  const ledger = await getBookingLedger(supabase, tenantId, id);
  res.json({ ...data, ledger });
});

export const deleteBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data: existing, error: fetchError } = await supabase
    .from('bookings')
    .select('id')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (!existing) throw new HttpError(404, 'Booking not found');

  const { error: linksDelErr } = await supabase
    .from('booking_assets')
    .delete()
    .eq('booking_id', id);
  if (linksDelErr) throw linksDelErr;

  const { error } = await supabase.from('bookings').delete().eq('id', id).eq('tenant_id', tenantId);

  if (error) throw error;
  res.json({ message: 'Booking deleted successfully' });
});

export const ensureBookingShareToken = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data: existing, error } = await supabase
    .from('bookings')
    .select('id, share_token')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!existing) throw new HttpError(404, 'Booking not found');

  if (existing.share_token) {
    res.json({ shareToken: existing.share_token });
    return;
  }

  const token = crypto.randomBytes(18).toString('base64url');
  const { error: updateErr } = await supabase
    .from('bookings')
    .update({ share_token: token, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('tenant_id', tenantId);

  if (updateErr) throw updateErr;
  res.json({ shareToken: token });
});

export const getBookingPayments = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data: booking, error: bookingErr } = await supabase
    .from('bookings')
    .select('id')
    .eq('id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (bookingErr) throw bookingErr;
  if (!booking) throw new HttpError(404, 'Booking not found');

  const { data: payments, error } = await supabase
    .from('payments')
    .select('*')
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId)
    .order('paid_at', { ascending: false });

  if (error) throw error;

  const list = payments || [];
  res.json({
    payments: list,
    summary: summarizePayments(list),
  });
});

export const addBookingPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data: booking, error: bookingErr } = await supabase
    .from('bookings')
    .select('id, status, actual_handover_at')
    .eq('id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (bookingErr) throw bookingErr;
  if (!booking) throw new HttpError(404, 'Booking not found');

  const rawAmount = Number(req.body?.amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    throw new HttpError(400, 'Payment amount must be a positive number.');
  }
  const amount = roundMoney(rawAmount);
  const kind = validateEnum(req.body?.kind, MANUAL_PAYMENT_KINDS, 'kind');

  if (booking.status === 'Cancelled' && !booking.actual_handover_at) {
    if (kind === 'deposit_applied') {
      throw new HttpError(400, 'Cannot apply deposit to a booking cancelled before handover.');
    }
    if (kind !== 'deposit_refund') {
      throw new HttpError(
        400,
        'Cannot record new charges or payments on a booking cancelled before handover.',
      );
    }
  }
  const method = optionalString(req.body?.method) || (kind === 'deposit_applied' ? 'Deposit' : 'Cash');
  const note = optionalString(req.body?.note) ?? null;
  const paidAtRaw = optionalString(req.body?.paid_at);
  let paidAt = new Date().toISOString();
  if (paidAtRaw) {
    const parsed = new Date(paidAtRaw);
    if (isNaN(parsed.getTime())) {
      throw new HttpError(400, 'Invalid paid_at timestamp.');
    }
    paidAt = parsed.toISOString();
  }

  const { data: payment, error } = await supabase.rpc('add_payment_ledger_entry_atomic', {
    p_tenant_id: tenantId,
    p_booking_id: bookingId,
    p_amount: amount,
    p_kind: kind,
    p_method: method,
    p_note: note,
    p_paid_at: paidAt,
  });

  if (error || !payment) {
    throw error ? mapLedgerRpcError(error) : new HttpError(500, 'Failed to record payment entry.');
  }

  const summary = await getBookingLedger(supabase, tenantId, bookingId);
  let bookingStatus = booking.status;

  if (booking.status === 'Overdue Payment' && summary.amountDue === 0) {
    const { error: statusErr } = await supabase
      .from('bookings')
      .update({ status: 'Ready for Pickup', updated_at: new Date().toISOString() })
      .eq('id', bookingId)
      .eq('tenant_id', tenantId);
    if (!statusErr) {
      bookingStatus = 'Ready for Pickup';
    }
  }

  res.status(201).json({
    payment,
    summary,
    bookingStatus,
  });
});

export const reverseBookingPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const paymentId = requireUuid(req.params.paymentId, 'payment id');
  const reason = optionalString(req.body?.reason) ?? null;
  const supabase = getAdminClient();

  const { data: reversal, error } = await supabase.rpc('reverse_payment_ledger_entry_atomic', {
    p_tenant_id: tenantId,
    p_booking_id: bookingId,
    p_payment_id: paymentId,
    p_reason: reason,
  });

  if (error || !reversal) {
    throw error ? mapLedgerRpcError(error) : new HttpError(500, 'Failed to reverse payment entry.');
  }

  // Do NOT auto-change booking status on reversal — surface balanceAfterReversal so UI can warn
  const summary = await getBookingLedger(supabase, tenantId, bookingId);

  res.status(201).json({
    reversal,
    summary,
    balanceAfterReversal: summary.amountDue,
  });
});

export const deleteBookingPayment = asyncHandler(async (_req: AuthRequest, _res: Response) => {
  throw new HttpError(
    405,
    'Payment ledger rows are immutable and cannot be deleted. Use POST /api/bookings/:id/payments/:paymentId/reverse instead.',
  );
});

export const extendBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const rawNewEnd = requireString(req.body?.new_end_date, 'new_end_date');
  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Booking not found');
  if (existing.status === 'Cancelled' || existing.status === 'Completed') {
    throw new HttpError(400, `Cannot extend a ${existing.status.toLowerCase()} booking.`);
  }

  const currentEnd = new Date(existing.end_date);
  const newEnd = new Date(rawNewEnd);
  if (isNaN(newEnd.getTime())) {
    throw new HttpError(400, 'Invalid new_end_date format.');
  }
  const currentStart = new Date(existing.start_date);
  if (newEnd <= currentEnd) {
    throw new HttpError(400, 'New return date must be after the current end date.');
  }

  const { data: links, error: linksErr } = await supabase
    .from('booking_assets')
    .select('asset_id')
    .eq('booking_id', bookingId);
  if (linksErr) throw linksErr;

  const assetIds = (links || []).map((l) => l.asset_id).filter(Boolean);

  await validateBookingAssetsAvailability(
    supabase,
    tenantId,
    assetIds,
    currentStart,
    newEnd,
    existing.status,
    bookingId,
  );

  const existingTaxRate = Number(existing.tax_rate ?? 0);
  const pricing = await calculateAuthoritativeBookingTotals(
    supabase,
    tenantId,
    assetIds,
    currentStart,
    newEnd,
    existing.delivery_type,
    existing.insurance_type,
    existing.discount_type,
    existing.discount_value,
    existing.status !== 'Draft'
      ? {
          taxEnabled: existingTaxRate > 0,
          taxRate: existingTaxRate,
          taxName: existing.tax_name,
        }
      : undefined,
  );

  const currentLedger = await getBookingLedger(supabase, tenantId, bookingId);
  const previousTotal = currentLedger.rentCharged;
  const newTotal = pricing.total_amount;
  const deltaAmount = roundMoney(newTotal - previousTotal);
  const addedDays = Math.max(
    1,
    Math.round(
      (new Date(newEnd.getFullYear(), newEnd.getMonth(), newEnd.getDate()).getTime() -
        new Date(
          currentEnd.getFullYear(),
          currentEnd.getMonth(),
          currentEnd.getDate(),
        ).getTime()) /
        (24 * 60 * 60 * 1000),
    ),
  );

  const updates: BookingUpdate = {
    end_date: newEnd.toISOString(),
    subtotal: pricing.subtotal,
    discount: pricing.discount,
    tax_amount: pricing.tax_amount,
    tax_rate: pricing.tax_rate,
    tax_name: pricing.tax_name,
    total_amount: newTotal,
    updated_at: new Date().toISOString(),
  };

  const ledgerEntries: Array<{ kind: string; amount: number; method: string; note: string }> = [];
  if (existing.status !== 'Draft') {
    if (deltaAmount > 0) {
      ledgerEntries.push({
        kind: 'rent_charge',
        amount: deltaAmount,
        method: 'System',
        note: `Booking extended by ${addedDays} day${addedDays === 1 ? '' : 's'}`,
      });
    } else if (deltaAmount < 0) {
      ledgerEntries.push({
        kind: 'rent_credit',
        amount: Math.abs(deltaAmount),
        method: 'System',
        note: `Booking pricing adjustment on extension`,
      });
    }
  }

  const { data: rpcUpdated, error: rpcError } = await supabase.rpc('update_booking_atomic', {
    p_booking_id: bookingId,
    p_tenant_id: tenantId,
    p_updates: updates as unknown as Json,
    p_replace_assets: false,
    p_asset_ids: assetIds,
    p_ledger_entries: ledgerEntries as unknown as Json,
  });

  if (rpcError || !rpcUpdated) {
    if (isRpcMissingError(rpcError)) {
      throw new HttpError(
        500,
        'Database migration 20261222_ledger_single_source_of_truth.sql must be applied before extending bookings.',
      );
    }
    throw rpcError || new HttpError(500, 'Failed to extend booking.');
  }

  const updatedBooking = rpcUpdated;
  const ledger = await getBookingLedger(supabase, tenantId, bookingId);

  try {
    await supabase.from('notifications').insert({
      tenant_id: tenantId,
      title: 'Booking Extended',
      message: `Booking ${bookingId.slice(0, 8).toUpperCase()} extended by ${addedDays} day${addedDays === 1 ? '' : 's'} to ${formatDate(newEnd)}.`,
      type: 'info',
      link: `/bookings?bookingId=${bookingId}`,
      is_read: false,
    });
  } catch {
    // Non-fatal
  }

  res.json({
    booking: { ...updatedBooking, ledger },
    ledger,
    previousTotal,
    newTotal,
    deltaAmount,
    addedDays,
  });
});

export const returnBooking = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('bookings')
    .select('id, status, start_date, end_date, notes, actual_handover_at')
    .eq('id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Booking not found');
  if (!['Active', 'Out for Delivery'].includes(existing.status)) {
    throw new HttpError(
      400,
      'Booking must be handed over (Active or Out for Delivery) before it can be marked Completed.',
    );
  }

  await verifyBookingAssetsForTransition(supabase, tenantId, bookingId, 'Completed');

  const validatedReturnAt = parseOptionalTimestamp(req.body?.actual_return_at, 'actual_return_at');
  const resolvedReturnAt = validatedReturnAt ?? new Date().toISOString();

  const lateFeeWaived = Boolean(req.body?.late_fee_waived);
  const rawLateFee = optionalNonNegativeNumber(req.body?.late_fee_amount, 'late_fee_amount') ?? 0;
  const lateFeeApplied = lateFeeWaived ? 0 : roundMoney(rawLateFee);
  const calculatedLateFee =
    optionalNonNegativeNumber(req.body?.calculated_late_fee, 'calculated_late_fee') ?? 0;
  const lateFeeNote = optionalString(req.body?.late_fee_note);
  const waiveReason = optionalString(req.body?.waive_reason);

  const updates: BookingUpdate = {
    status: 'Completed',
    actual_return_at: resolvedReturnAt,
    updated_at: new Date().toISOString(),
  };

  const ledgerEntries: Array<{
    kind: string;
    amount: number;
    method: string;
    note: string;
    paid_at?: string;
  }> = [];

  if (lateFeeApplied > 0) {
    ledgerEntries.push({
      kind: 'late_fee',
      amount: lateFeeApplied,
      method: 'System',
      paid_at: resolvedReturnAt,
      note: lateFeeNote || 'Late return fee recorded on return',
    });
  } else if (lateFeeWaived) {
    const calcLabel = calculatedLateFee > 0 ? ` (calculated ₹${Math.round(calculatedLateFee)})` : '';
    const auditLine = waiveReason
      ? `Late fee waived${calcLabel}: ${waiveReason}`
      : `Late fee waived${calcLabel}`;
    updates.notes = existing.notes ? `${existing.notes}\n${auditLine}` : auditLine;
  }

  const { data: rpcUpdated, error: rpcError } = await supabase.rpc('update_booking_atomic', {
    p_booking_id: bookingId,
    p_tenant_id: tenantId,
    p_updates: updates as unknown as Json,
    p_replace_assets: false,
    p_asset_ids: [],
    p_ledger_entries: ledgerEntries as unknown as Json,
  });

  if (rpcError || !rpcUpdated) {
    if (isRpcMissingError(rpcError)) {
      throw new HttpError(
        500,
        'Database migration 20261224_handover_return_timestamps.sql must be applied before returning bookings.',
      );
    }
    throw rpcError || new HttpError(500, 'Failed to return booking.');
  }

  await syncAssetsForBookingStatus(
    supabase,
    tenantId,
    bookingId,
    'Completed',
    existing.start_date,
    existing.actual_handover_at,
  );

  const ledger = await getBookingLedger(supabase, tenantId, bookingId);

  res.json({
    booking: { ...rpcUpdated, ledger },
    ledger,
    lateFeeApplied,
    lateFeeWaived,
  });
});
