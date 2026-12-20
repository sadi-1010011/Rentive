import crypto from 'node:crypto';
import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import {
  calculateAuthoritativeBookingTotals,
  summarizePayments,
  syncAssetsForBookingStatus,
  validateBookingAssetsAvailability,
  verifyCustomerOwnership,
} from '../services/booking.service';
import type { Database, Json } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import {
  getEndOfToday,
  optionalNonNegativeNumber,
  optionalString,
  parseValidDateRange,
  requireString,
  requireUuid,
  validateEnum,
} from '../utils/validation';

type BookingInsert = Database['public']['Tables']['bookings']['Insert'];
type BookingUpdate = Database['public']['Tables']['bookings']['Update'];
type BookingAssetInsert = Database['public']['Tables']['booking_assets']['Insert'];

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

const PAYMENT_KINDS = [
  'advance',
  'balance',
  'deposit_hold',
  'deposit_refund',
  'damage_fee',
  'late_fee',
] as const;

async function syncAdvancePaidFromLedger(
  supabase: ReturnType<typeof getAdminClient>,
  tenantId: string,
  bookingId: string,
): Promise<number> {
  const { data: rows, error } = await supabase
    .from('payments')
    .select('amount, kind')
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId);
  if (error) throw error;
  const summary = summarizePayments(rows || []);
  const { error: updateErr } = await supabase
    .from('bookings')
    .update({ advance_paid: summary.rentPaid, updated_at: new Date().toISOString() })
    .eq('id', bookingId)
    .eq('tenant_id', tenantId);
  if (updateErr) throw updateErr;
  return summary.rentPaid;
}

function isRpcMissingError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST202' ||
    error.code === '42883' ||
    Boolean(error.message?.includes('Could not find the function'))
  );
}

export const getBookings = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 12);

  if (!pagination) {
    const { data, error } = await supabase
      .from('bookings')
      .select(
        '*, customers(name, email, phone, tier, avatar_url), booking_assets(asset_id, assets(id, name, sku, daily_rate))',
      )
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
    return;
  }

  let query = supabase
    .from('bookings')
    .select(
      '*, customers(name, email, phone, tier, avatar_url), booking_assets(asset_id, assets(id, name, sku, daily_rate))',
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
  res.json(buildPaginatedResponse(data || [], count, pagination));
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
  res.json(data);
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
  } = req.body;

  const validatedCustomerId = requireUuid(customer_id, 'customer_id');
  const validatedStart = requireString(start_date, 'start_date');
  const validatedEnd = requireString(end_date, 'end_date');
  const { start: reqStart, end: reqEnd } = parseValidDateRange(validatedStart, validatedEnd);

  const initialStatus =
    status !== undefined ? validateEnum(status, BOOKING_STATUSES, 'status') : 'Ready for Pickup';

  const supabase = getAdminClient();
  await verifyCustomerOwnership(supabase, tenantId, validatedCustomerId);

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
    advance_paid: optionalNonNegativeNumber(advance_paid, 'advance_paid') ?? null,
    security_deposit: optionalNonNegativeNumber(security_deposit, 'security_deposit') ?? null,
    notes: optionalString(notes) ?? null,
    payment_method: optionalString(payment_method) ?? null,
    discount_type: resolvedDiscountType,
    discount_value: resolvedDiscountValue,
  };

  let booking: Database['public']['Tables']['bookings']['Row'];

  // Prefer atomic Postgres RPC when migration has been applied
  const { data: rpcBooking, error: rpcError } = await supabase.rpc('create_booking_atomic', {
    p_booking: newBooking as unknown as Json,
    p_asset_ids: targetAssetIds,
  });

  if (!rpcError && rpcBooking) {
    booking = rpcBooking;
  } else if (isRpcMissingError(rpcError)) {
    const { data: insertedBooking, error: bookingError } = await supabase
      .from('bookings')
      .insert(newBooking)
      .select()
      .single();

    if (bookingError) throw bookingError;
    booking = insertedBooking;

    if (targetAssetIds.length > 0) {
      const bookingAssets: BookingAssetInsert[] = targetAssetIds.map((asset_id) => ({
        booking_id: insertedBooking.id,
        asset_id,
      }));

      const { error: assetsError } = await supabase.from('booking_assets').insert(bookingAssets);
      if (assetsError) {
        await supabase.from('bookings').delete().eq('id', insertedBooking.id);
        throw new HttpError(500, `Failed to attach assets: ${assetsError.message}`);
      }

      const todayEnd = getEndOfToday();
      if (
        (newBooking.status === 'Active' || newBooking.status === 'Out for Delivery') &&
        reqStart <= todayEnd
      ) {
        await supabase
          .from('assets')
          .update({ status: 'Rented', updated_at: new Date().toISOString() })
          .in('id', targetAssetIds)
          .eq('tenant_id', tenantId);
      }
    }
  } else {
    throw rpcError;
  }

  if (newBooking.advance_paid && newBooking.advance_paid > 0) {
    try {
      await supabase.from('payments').insert({
        tenant_id: tenantId,
        booking_id: booking.id,
        amount: newBooking.advance_paid,
        kind: 'advance',
        method: newBooking.payment_method || 'Cash',
        note: 'Initial advance recorded at booking creation',
      });
    } catch {
      // Non-fatal if ledger insert fails
    }
  }

  if (newBooking.status !== 'Draft') {
    try {
      await supabase.from('notifications').insert({
        tenant_id: tenantId,
        title: 'New Booking Created',
        message: `Booking scheduled from ${new Date(validatedStart).toLocaleDateString()} to ${new Date(validatedEnd).toLocaleDateString()}.`,
        type: 'success',
        link: '/bookings',
        is_read: false,
      });
    } catch {
      // Non-fatal if notifications insert fails
    }
  }

  res.status(201).json(booking);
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
    advance_paid,
    security_deposit,
    notes,
    payment_method,
    discount_type,
    discount_value,
    cancellation_reason,
  } = req.body;

  const supabase = getAdminClient();

  const { data: existingBooking, error: existingErr } = await supabase
    .from('bookings')
    .select(
      'id, status, start_date, end_date, notes, delivery_type, insurance_type, discount_type, discount_value',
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
  if (advance_paid !== undefined) {
    updates.advance_paid = optionalNonNegativeNumber(advance_paid, 'advance_paid') ?? null;
  }
  if (security_deposit !== undefined) {
    updates.security_deposit =
      optionalNonNegativeNumber(security_deposit, 'security_deposit') ?? null;
  }
  if (payment_method !== undefined) updates.payment_method = optionalString(payment_method) ?? null;
  if (discount_type !== undefined) updates.discount_type = optionalString(discount_type) ?? null;
  if (discount_value !== undefined) {
    updates.discount_value = optionalNonNegativeNumber(discount_value, 'discount_value') ?? null;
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

  if (updates.status && updates.status !== existingBooking.status) {
    const todayEnd = getEndOfToday();

    if (
      (updates.status === 'Active' || updates.status === 'Completed') &&
      effectiveStart > todayEnd
    ) {
      throw new HttpError(
        400,
        `Cannot mark a future booking as ${updates.status} before its scheduled start date.`,
      );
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

  // Authoritative server-side recalculation whenever pricing inputs change
  if (pricingFieldsChanged && targetAssetIds.length > 0) {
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
    );
    updates.subtotal = pricing.subtotal;
    updates.discount = pricing.discount;
    updates.tax_amount = pricing.tax_amount;
    updates.tax_rate = pricing.tax_rate;
    updates.tax_name = pricing.tax_name;
    updates.total_amount = pricing.total_amount;
  }

  let data: Database['public']['Tables']['bookings']['Row'];

  const { data: rpcUpdated, error: rpcError } = await supabase.rpc('update_booking_atomic', {
    p_booking_id: id,
    p_tenant_id: tenantId,
    p_updates: updates as unknown as Json,
    p_replace_assets: replaceAssets,
    p_asset_ids: targetAssetIds,
  });

  if (!rpcError && rpcUpdated) {
    data = rpcUpdated;
  } else if (isRpcMissingError(rpcError)) {
    const { data: updatedRow, error } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) throw error;
    data = updatedRow;

    if (replaceAssets) {
      const { error: deleteErr } = await supabase
        .from('booking_assets')
        .delete()
        .eq('booking_id', id);
      if (deleteErr) throw deleteErr;

      if (targetAssetIds.length > 0) {
        const bookingAssets: BookingAssetInsert[] = targetAssetIds.map((asset_id) => ({
          booking_id: existingBooking.id,
          asset_id,
        }));
        const { error: insertAssetsErr } = await supabase
          .from('booking_assets')
          .insert(bookingAssets);
        if (insertAssetsErr) throw insertAssetsErr;
      }
    }
  } else {
    throw rpcError;
  }

  if (updates.status) {
    await syncAssetsForBookingStatus(supabase, tenantId, id, updates.status, effectiveStartStr);
  }

  res.json(data);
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
    .select('id, security_deposit, total_amount, advance_paid')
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
    .select('id, status')
    .eq('id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (bookingErr) throw bookingErr;
  if (!booking) throw new HttpError(404, 'Booking not found');

  const rawAmount = Number(req.body?.amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    throw new HttpError(400, 'Payment amount must be a positive number.');
  }
  const amount = Math.round(rawAmount * 100) / 100;
  const kind = validateEnum(req.body?.kind, PAYMENT_KINDS, 'kind');
  const method = optionalString(req.body?.method) || 'Cash';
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

  const { data: payment, error } = await supabase
    .from('payments')
    .insert({
      tenant_id: tenantId,
      booking_id: bookingId,
      amount,
      kind,
      method,
      note,
      paid_at: paidAt,
    })
    .select()
    .single();

  if (error) throw error;

  let syncedAdvancePaid: number | undefined;
  if (kind === 'advance' || kind === 'balance') {
    syncedAdvancePaid = await syncAdvancePaidFromLedger(supabase, tenantId, bookingId);
  }

  const { data: allPayments } = await supabase
    .from('payments')
    .select('amount, kind')
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId);

  res.status(201).json({
    payment,
    advancePaid: syncedAdvancePaid,
    summary: summarizePayments(allPayments || []),
  });
});

export const deleteBookingPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const bookingId = requireUuid(req.params.id, 'booking id');
  const paymentId = requireUuid(req.params.paymentId, 'payment id');
  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('payments')
    .select('id, kind')
    .eq('id', paymentId)
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Payment entry not found');

  const { error: delErr } = await supabase
    .from('payments')
    .delete()
    .eq('id', paymentId)
    .eq('tenant_id', tenantId);
  if (delErr) throw delErr;

  if (existing.kind === 'advance' || existing.kind === 'balance') {
    await syncAdvancePaidFromLedger(supabase, tenantId, bookingId);
  }

  const { data: remaining } = await supabase
    .from('payments')
    .select('amount, kind')
    .eq('booking_id', bookingId)
    .eq('tenant_id', tenantId);

  res.json({
    message: 'Payment entry removed',
    summary: summarizePayments(remaining || []),
  });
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
  );

  const previousTotal = Number(existing.total_amount ?? 0);
  const newTotal = pricing.total_amount;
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

  let updatedBooking: Database['public']['Tables']['bookings']['Row'];
  const { data: rpcUpdated, error: rpcError } = await supabase.rpc('update_booking_atomic', {
    p_booking_id: bookingId,
    p_tenant_id: tenantId,
    p_updates: updates as unknown as Json,
    p_replace_assets: false,
    p_asset_ids: assetIds,
  });

  if (!rpcError && rpcUpdated) {
    updatedBooking = rpcUpdated;
  } else if (isRpcMissingError(rpcError)) {
    const { data: fallbackRow, error: updErr } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', bookingId)
      .eq('tenant_id', tenantId)
      .select()
      .single();
    if (updErr) throw updErr;
    updatedBooking = fallbackRow;
  } else {
    throw rpcError;
  }

  try {
    await supabase.from('notifications').insert({
      tenant_id: tenantId,
      title: 'Booking Extended',
      message: `Booking ${bookingId.slice(0, 8).toUpperCase()} extended by ${addedDays} day${addedDays === 1 ? '' : 's'} to ${newEnd.toLocaleDateString()}.`,
      type: 'info',
      link: `/bookings?bookingId=${bookingId}`,
      is_read: false,
    });
  } catch {
    // Non-fatal
  }

  res.json({
    booking: updatedBooking,
    previousTotal,
    newTotal,
    deltaAmount: Math.round((newTotal - previousTotal) * 100) / 100,
    addedDays,
  });
});
