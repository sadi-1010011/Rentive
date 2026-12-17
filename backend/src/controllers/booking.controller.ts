import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import {
  syncAssetsForBookingStatus,
  validateBookingAssetsAvailability,
  verifyCustomerOwnership,
} from '../services/booking.service';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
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

export const getBookings = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('bookings')
    .select(
      '*, customers(name, email, phone), booking_assets(asset_id, assets(id, name, sku, daily_rate))',
    )
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  res.json(data);
});

export const getBookingById = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'booking id');
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('bookings')
    .select('*, customers(name, email, phone), booking_assets(asset_id, assets(*))')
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
    total_amount,
    delivery_type,
    insurance_type,
    asset_ids,
    subtotal,
    discount,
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
    ? asset_ids.map((aid) => requireUuid(aid, 'asset_id'))
    : [];

  await validateBookingAssetsAvailability(
    supabase,
    tenantId,
    targetAssetIds,
    reqStart,
    reqEnd,
    initialStatus,
  );

  const newBooking: BookingInsert = {
    tenant_id: tenantId,
    customer_id: validatedCustomerId,
    start_date: validatedStart,
    end_date: validatedEnd,
    status: initialStatus,
    total_amount: optionalNonNegativeNumber(total_amount, 'total_amount') ?? 0,
    delivery_type: optionalString(delivery_type) ?? null,
    insurance_type: optionalString(insurance_type) ?? null,
    subtotal: optionalNonNegativeNumber(subtotal, 'subtotal') ?? null,
    discount: optionalNonNegativeNumber(discount, 'discount') ?? null,
    advance_paid: optionalNonNegativeNumber(advance_paid, 'advance_paid') ?? null,
    security_deposit: optionalNonNegativeNumber(security_deposit, 'security_deposit') ?? null,
    notes: optionalString(notes) ?? null,
    payment_method: optionalString(payment_method) ?? null,
    discount_type: optionalString(discount_type) ?? null,
    discount_value: optionalNonNegativeNumber(discount_value, 'discount_value') ?? null,
  };

  const { data: booking, error: bookingError } = await supabase
    .from('bookings')
    .insert(newBooking)
    .select()
    .single();

  if (bookingError) throw bookingError;

  if (targetAssetIds.length > 0) {
    const bookingAssets: BookingAssetInsert[] = targetAssetIds.map((asset_id) => ({
      booking_id: booking.id,
      asset_id,
    }));

    const { error: assetsError } = await supabase.from('booking_assets').insert(bookingAssets);
    if (assetsError) {
      await supabase.from('bookings').delete().eq('id', booking.id);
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
    total_amount,
    delivery_type,
    insurance_type,
    subtotal,
    discount,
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
    .select('id, status, start_date, end_date, notes')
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
  if (total_amount !== undefined) {
    updates.total_amount = optionalNonNegativeNumber(total_amount, 'total_amount') ?? 0;
  }
  if (delivery_type !== undefined) updates.delivery_type = optionalString(delivery_type) ?? null;
  if (insurance_type !== undefined) updates.insurance_type = optionalString(insurance_type) ?? null;
  if (subtotal !== undefined)
    updates.subtotal = optionalNonNegativeNumber(subtotal, 'subtotal') ?? null;
  if (discount !== undefined)
    updates.discount = optionalNonNegativeNumber(discount, 'discount') ?? null;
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

  const shouldRevalidateAssets =
    Array.isArray(asset_ids) ||
    start_date !== undefined ||
    end_date !== undefined ||
    (existingBooking.status === 'Draft' && effectiveStatus !== 'Draft');

  let targetAssetIds: string[] = Array.isArray(asset_ids)
    ? asset_ids.map((aid) => requireUuid(aid, 'asset_id'))
    : [];

  if (shouldRevalidateAssets && !['Draft', 'Completed', 'Cancelled'].includes(effectiveStatus)) {
    if (!Array.isArray(asset_ids)) {
      const { data: currentLinks, error: linksErr } = await supabase
        .from('booking_assets')
        .select('asset_id')
        .eq('booking_id', id);
      if (linksErr) throw linksErr;
      targetAssetIds = (currentLinks || []).map((l) => l.asset_id).filter(Boolean);
    }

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

  const { data, error } = await supabase
    .from('bookings')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select()
    .single();

  if (error) throw error;

  if (Array.isArray(asset_ids)) {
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
