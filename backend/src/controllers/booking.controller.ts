import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { Database } from '../types/database.types';

type BookingInsert = Database['public']['Tables']['bookings']['Insert'];
type BookingUpdate = Database['public']['Tables']['bookings']['Update'];
type BookingAssetInsert = Database['public']['Tables']['booking_assets']['Insert'];

export const getBookings = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('bookings')
      .select('*, customers(name, email), booking_assets(assets(id, name, sku, daily_rate))')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getBookingById = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('bookings')
      .select('*, customers(name, email, phone), booking_assets(assets(*))')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (error) throw error;

    if (status) {
      const { data: linkedAssets } = await supabase
        .from('booking_assets')
        .select('asset_id')
        .eq('booking_id', id);

      const assetIds = (linkedAssets || []).map((la: any) => la.asset_id).filter(Boolean);
      if (assetIds.length > 0) {
        if (status === 'Active' || status === 'Out for Delivery') {
          await supabase
            .from('assets')
            .update({ status: 'Rented', updated_at: new Date().toISOString() })
            .in('id', assetIds)
            .eq('tenant_id', tenantId);
        } else if (status === 'Completed' || status === 'Cancelled') {
          await supabase
            .from('assets')
            .update({ status: 'Available', updated_at: new Date().toISOString() })
            .in('id', assetIds)
            .eq('tenant_id', tenantId);
        }
      }
    }

    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const createBooking = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { customer_id, start_date, end_date, status, total_amount, delivery_type, insurance_type, asset_ids, subtotal, discount, advance_paid, security_deposit, notes, payment_method, discount_type, discount_value } = req.body;
    
    if (!customer_id || !start_date || !end_date) {
      return res.status(400).json({ error: 'customer_id, start_date, and end_date are required' });
    }

    const reqStart = new Date(start_date);
    const reqEnd = new Date(end_date);
    if (isNaN(reqStart.getTime()) || isNaN(reqEnd.getTime()) || reqStart > reqEnd) {
      return res.status(400).json({ error: 'Invalid date range: start_date must be on or before end_date' });
    }

    const supabase = getAdminClient();

    // Validate asset ownership, maintenance status, and date overlaps for non-Draft bookings
    if (asset_ids && Array.isArray(asset_ids) && asset_ids.length > 0) {
      const { data: ownedAssets, error: ownedErr } = await supabase
        .from('assets')
        .select('id, name, status')
        .in('id', asset_ids)
        .eq('tenant_id', tenantId);

      if (ownedErr) throw ownedErr;
      if (!ownedAssets || ownedAssets.length !== new Set(asset_ids).size) {
        return res.status(400).json({ error: 'One or more selected assets were not found' });
      }

      if ((status || 'Upcoming') !== 'Draft') {
        const maintenanceAsset = ownedAssets.find((a: any) => a.status === 'Maintenance');
        if (maintenanceAsset) {
          return res.status(409).json({
            error: `Asset "${maintenanceAsset.name}" is currently under maintenance and cannot be booked.`
          });
        }

        const { data: existingLinks, error: linkErr } = await supabase
          .from('booking_assets')
          .select('asset_id, bookings!inner(id, start_date, end_date, status, tenant_id)')
          .in('asset_id', asset_ids)
          .eq('bookings.tenant_id', tenantId);

        if (linkErr) throw linkErr;

        const conflictingAssetIds = new Set<string>();
        (existingLinks || []).forEach((link: any) => {
          const b = link.bookings;
          if (!b || ['Completed', 'Cancelled', 'Draft'].includes(b.status)) return;
          const bStart = new Date(b.start_date);
          const bEnd = new Date(b.end_date);
          if (bStart <= reqEnd && bEnd >= reqStart) {
            conflictingAssetIds.add(link.asset_id);
          }
        });

        if (conflictingAssetIds.size > 0) {
          const names = ownedAssets
            .filter((a: any) => conflictingAssetIds.has(a.id))
            .map((a: any) => a.name)
            .join(', ');
          return res.status(409).json({
            error: `Booking conflict: ${names} already booked for the selected dates.`
          });
        }
      }
    }

    const newBooking: BookingInsert = {
      tenant_id: tenantId,
      customer_id,
      start_date,
      end_date,
      status: status || 'Upcoming',
      total_amount: total_amount || 0,
      delivery_type,
      insurance_type,
      subtotal,
      discount,
      advance_paid,
      security_deposit,
      notes,
      payment_method,
      discount_type,
      discount_value
    };
    
    // 1. Create the booking
    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .insert(newBooking)
      .select()
      .single();

    if (bookingError) throw bookingError;

    // 2. Create the associated booking_assets if any
    if (asset_ids && Array.isArray(asset_ids) && asset_ids.length > 0) {
      const bookingAssets: BookingAssetInsert[] = asset_ids.map((asset_id: string) => ({
        booking_id: booking.id,
        asset_id,
      }));

      const { error: assetsError } = await supabase
        .from('booking_assets')
        .insert(bookingAssets);
      
      if (assetsError) {
        // Rollback attempt (since Supabase JS client doesn't support generic transactions yet)
        await supabase.from('bookings').delete().eq('id', booking.id);
        throw new Error(`Failed to attach assets: ${assetsError.message}`);
      }

      if (newBooking.status === 'Active' || newBooking.status === 'Out for Delivery') {
        await supabase
          .from('assets')
          .update({ status: 'Rented', updated_at: new Date().toISOString() })
          .in('id', asset_ids)
          .eq('tenant_id', tenantId);
      }
    }

    // Create notification for non-draft bookings
    if (newBooking.status !== 'Draft') {
      try {
        await supabase.from('notifications').insert({
          tenant_id: tenantId,
          title: 'New Booking Created',
          message: `Booking scheduled from ${new Date(start_date).toLocaleDateString()} to ${new Date(end_date).toLocaleDateString()}.`,
          type: 'success',
          link: '/bookings',
          is_read: false,
        });
      } catch {
        // Non-fatal if notifications insert fails
      }
    }

    // Return the created booking
    res.status(201).json(booking);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateBooking = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { start_date, end_date, status, total_amount, delivery_type, insurance_type, subtotal, discount, advance_paid, security_deposit, notes, payment_method, discount_type, discount_value, cancellation_reason } = req.body;

    const updates: BookingUpdate = {
      updated_at: new Date().toISOString()
    };
    if (start_date !== undefined) updates.start_date = start_date;
    if (end_date !== undefined) updates.end_date = end_date;
    if (status !== undefined) updates.status = status;
    if (total_amount !== undefined) updates.total_amount = total_amount;
    if (delivery_type !== undefined) updates.delivery_type = delivery_type;
    if (insurance_type !== undefined) updates.insurance_type = insurance_type;
    if (subtotal !== undefined) updates.subtotal = subtotal;
    if (discount !== undefined) updates.discount = discount;
    if (advance_paid !== undefined) updates.advance_paid = advance_paid;
    if (security_deposit !== undefined) updates.security_deposit = security_deposit;
    if (payment_method !== undefined) updates.payment_method = payment_method;
    if (discount_type !== undefined) updates.discount_type = discount_type;
    if (discount_value !== undefined) updates.discount_value = discount_value;

    if (notes !== undefined || cancellation_reason) {
      updates.notes = cancellation_reason
        ? (notes ? `${notes}\nCancellation Reason: ${cancellation_reason}` : `Cancellation Reason: ${cancellation_reason}`)
        : notes;
    }

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) throw error;

    if (status) {
      const { data: linkedAssets } = await supabase
        .from('booking_assets')
        .select('asset_id')
        .eq('booking_id', id);

      const assetIds = (linkedAssets || []).map((la: any) => la.asset_id).filter(Boolean);
      if (assetIds.length > 0) {
        if (status === 'Active' || status === 'Out for Delivery') {
          await supabase
            .from('assets')
            .update({ status: 'Rented', updated_at: new Date().toISOString() })
            .in('id', assetIds)
            .eq('tenant_id', tenantId);
        } else if (status === 'Completed' || status === 'Cancelled') {
          await supabase
            .from('assets')
            .update({ status: 'Available', updated_at: new Date().toISOString() })
            .in('id', assetIds)
            .eq('tenant_id', tenantId);
        }
      }
    }

    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const deleteBooking = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();

    // Verify ownership before deleting related booking_assets
    const { data: existing, error: fetchError } = await supabase
      .from('bookings')
      .select('id')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (fetchError || !existing) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    // booking_assets should ideally have ON DELETE CASCADE setup in the database.
    // However, if it doesn't, we should delete the booking_assets first.
    await supabase.from('booking_assets').delete().eq('booking_id', id);

    const { error } = await supabase
      .from('bookings')
      .delete()
      .eq('id', id)
      .eq('tenant_id', tenantId);

    if (error) throw error;
    res.json({ message: 'Booking deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
