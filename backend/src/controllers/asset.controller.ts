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
    res.json(data);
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
      name,
      sku,
      category_id,
      daily_rate,
      replacement_value,
      image_url,
      status,
      health_score,
      updated_at: new Date().toISOString()
    };

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('assets')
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
