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

    const supabase = getAdminClient();
    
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

    const { start_date, end_date, status, total_amount, delivery_type, insurance_type, subtotal, discount, advance_paid, security_deposit, notes, payment_method, discount_type, discount_value } = req.body;

    const updates: BookingUpdate = {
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
      updated_at: new Date().toISOString()
    };

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (error) throw error;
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
