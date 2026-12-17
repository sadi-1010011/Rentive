import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { Database } from '../types/database.types';

type Asset = Database['public']['Tables']['assets']['Row'];
type AssetInsert = Database['public']['Tables']['assets']['Insert'];
type AssetUpdate = Database['public']['Tables']['assets']['Update'];

export const getAssets = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('assets')
      .select('*, categories(name)')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Reconcile asset availability against currently active bookings
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    const { data: activeLinks } = await supabase
      .from('booking_assets')
      .select('asset_id, bookings!inner(status, start_date, tenant_id)')
      .in('bookings.status', ['Active', 'Out for Delivery'])
      .eq('bookings.tenant_id', tenantId);

    const activeAssetIds = new Set(
      (activeLinks || [])
        .filter((link: any) => new Date(link.bookings.start_date) <= todayEnd)
        .map((link: any) => link.asset_id),
    );

    const reconciled = (data || []).map((asset) => {
      if (asset.status === 'Maintenance') return asset;
      if (activeAssetIds.has(asset.id)) {
        return { ...asset, status: 'Rented' as const };
      }
      return asset;
    });

    res.json(reconciled);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const getAssetById = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('assets')
      .select('*, categories(name)')
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .single();

    if (error) throw error;
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const createAsset = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { name, sku, category_id, daily_rate, replacement_value, image_url, status } = req.body;
    if (!name || !sku) return res.status(400).json({ error: 'Name and SKU are required' });

    const newAsset: AssetInsert = {
      tenant_id: tenantId,
      name,
      sku,
      category_id: category_id || null,
      daily_rate: daily_rate || 0,
      replacement_value: replacement_value || 0,
      image_url,
      status: status || 'Available',
      health_score: 100,
    };

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('assets')
      .insert(newAsset)
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateAsset = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { name, sku, category_id, daily_rate, replacement_value, image_url, status, health_score } = req.body;

    const updates: AssetUpdate = {
      updated_at: new Date().toISOString()
    };
    if (name !== undefined) updates.name = name;
    if (sku !== undefined) updates.sku = sku;
    if (category_id !== undefined) updates.category_id = category_id || null;
    if (daily_rate !== undefined) updates.daily_rate = daily_rate;
    if (replacement_value !== undefined) updates.replacement_value = replacement_value;
    if (image_url !== undefined) updates.image_url = image_url;
    if (status !== undefined) updates.status = status;
    if (health_score !== undefined) updates.health_score = health_score;

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('assets')
      .update(updates)
      .eq('id', id)
      .eq('tenant_id', tenantId)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) return res.status(404).json({ error: 'Asset not found' });
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const deleteAsset = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const { error } = await supabase
      .from('assets')
      .delete()
      .eq('id', id)
      .eq('tenant_id', tenantId);

    if (error) throw error;
    res.json({ message: 'Asset deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
