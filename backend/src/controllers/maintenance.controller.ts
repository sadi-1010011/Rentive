import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { Database } from '../types/database.types';

type MaintenanceLogInsert = Database['public']['Tables']['maintenance_logs']['Insert'];

export const getMaintenanceLogs = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { asset_id } = req.query;

    const supabase = getAdminClient();
    
    // First, verify the asset belongs to the tenant
    if (asset_id) {
      const { data: asset, error: assetError } = await supabase
        .from('assets')
        .select('id')
        .eq('id', asset_id)
        .eq('tenant_id', tenantId)
        .single();
        
      if (assetError || !asset) {
        return res.status(404).json({ error: 'Asset not found' });
      }
    } else {
      return res.status(400).json({ error: 'asset_id query parameter is required' });
    }

    const { data, error } = await supabase
      .from('maintenance_logs')
      .select('*')
      .eq('asset_id', asset_id)
      .order('date', { ascending: false });

    if (error) throw error;
    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const createMaintenanceLog = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { asset_id, description, date, technician, cost, status } = req.body;
    
    if (!asset_id || !description || !date) {
      return res.status(400).json({ error: 'asset_id, description, and date are required' });
    }

    const supabase = getAdminClient();
    
    // Verify asset belongs to tenant
    const { data: asset, error: assetError } = await supabase
      .from('assets')
      .select('id')
      .eq('id', asset_id)
      .eq('tenant_id', tenantId)
      .single();
      
    if (assetError || !asset) {
      return res.status(404).json({ error: 'Asset not found' });
    }

    const newLog: MaintenanceLogInsert = {
      asset_id,
      description,
      date,
      technician: technician || null,
      cost: cost || 0,
      status: status || 'Pending',
    };

    const { data, error } = await supabase
      .from('maintenance_logs')
      .insert(newLog)
      .select()
      .single();

    if (error) throw error;
    res.status(201).json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const updateMaintenanceLog = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const { status, description, date, technician, cost } = req.body;
    const supabase = getAdminClient();

    const { data: existing, error: fetchErr } = await supabase
      .from('maintenance_logs')
      .select('id, asset_id, assets!inner(tenant_id, status)')
      .eq('id', id)
      .eq('assets.tenant_id', tenantId)
      .single();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'Maintenance log not found' });
    }

    const updates: Record<string, any> = {};
    if (status !== undefined) updates.status = status;
    if (description !== undefined) updates.description = description;
    if (date !== undefined) updates.date = date;
    if (technician !== undefined) updates.technician = technician;
    if (cost !== undefined) updates.cost = cost;

    const { data, error } = await supabase
      .from('maintenance_logs')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    if (status === 'Completed' && (existing.assets as any)?.status === 'Maintenance') {
      await supabase
        .from('assets')
        .update({ status: 'Available', updated_at: new Date().toISOString() })
        .eq('id', existing.asset_id)
        .eq('tenant_id', tenantId);
    }

    res.json(data);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};

export const deleteMaintenanceLog = async (req: AuthRequest, res: Response) => {
  try {
    const tenantId = req.user?.id;
    const { id } = req.params;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized' });

    const supabase = getAdminClient();
    const { data: existing, error: fetchErr } = await supabase
      .from('maintenance_logs')
      .select('id, assets!inner(tenant_id)')
      .eq('id', id)
      .eq('assets.tenant_id', tenantId)
      .single();

    if (fetchErr || !existing) {
      return res.status(404).json({ error: 'Maintenance log not found' });
    }

    const { error } = await supabase.from('maintenance_logs').delete().eq('id', id);
    if (error) throw error;
    res.json({ message: 'Maintenance log deleted' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
};
