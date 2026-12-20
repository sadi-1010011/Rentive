import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { getActiveRentedAssetIds } from '../services/assetStatus.service';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination';
import {
  optionalNonNegativeNumber,
  optionalString,
  requireString,
  requireUuid,
  validateEnum,
} from '../utils/validation';

type MaintenanceLogInsert = Database['public']['Tables']['maintenance_logs']['Insert'];
type MaintenanceLogUpdate = Database['public']['Tables']['maintenance_logs']['Update'];

const MAINTENANCE_STATUSES = ['Pending', 'Completed'] as const;

interface MaintenanceAssetJoin {
  id: string;
  asset_id: string;
  assets:
    { tenant_id: string; status: string } | Array<{ tenant_id: string; status: string }> | null;
}

export const getMaintenanceLogs = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const assetId = requireUuid(req.query.asset_id, 'asset_id');
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 20);

  const { data: asset, error: assetError } = await supabase
    .from('assets')
    .select('id')
    .eq('id', assetId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (assetError) throw assetError;
  if (!asset) throw new HttpError(404, 'Asset not found');

  if (!pagination) {
    const { data, error } = await supabase
      .from('maintenance_logs')
      .select('*')
      .eq('asset_id', assetId)
      .order('date', { ascending: false });

    if (error) throw error;
    res.json(data);
    return;
  }

  let query = supabase
    .from('maintenance_logs')
    .select('*', { count: 'exact' })
    .eq('asset_id', assetId);

  const status = optionalString(req.query.status);
  if (status && status !== 'All') {
    query = query.eq('status', status);
  }

  const { data, count, error } = await query
    .order('date', { ascending: false })
    .range(pagination.from, pagination.to);

  if (error) throw error;
  res.json(buildPaginatedResponse(data || [], count, pagination));
});

export const createMaintenanceLog = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { asset_id, description, date, technician, cost, status } = req.body;

  const validatedAssetId = requireUuid(asset_id, 'asset_id');
  const validatedDescription = requireString(description, 'description');
  const validatedDate = requireString(date, 'date');
  const validatedStatus =
    status !== undefined ? validateEnum(status, MAINTENANCE_STATUSES, 'status') : 'Pending';

  const supabase = getAdminClient();

  const { data: asset, error: assetError } = await supabase
    .from('assets')
    .select('id')
    .eq('id', validatedAssetId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (assetError) throw assetError;
  if (!asset) throw new HttpError(404, 'Asset not found');

  const newLog: MaintenanceLogInsert = {
    asset_id: validatedAssetId,
    description: validatedDescription,
    date: validatedDate,
    technician: optionalString(technician) ?? null,
    cost: optionalNonNegativeNumber(cost, 'cost') ?? 0,
    status: validatedStatus,
  };

  const { data, error } = await supabase.from('maintenance_logs').insert(newLog).select().single();

  if (error) throw error;
  res.status(201).json(data);
});

export const updateMaintenanceLog = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'maintenance log id');
  const { status, description, date, technician, cost } = req.body;

  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('maintenance_logs')
    .select('id, asset_id, assets!inner(tenant_id, status)')
    .eq('id', id)
    .eq('assets.tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Maintenance log not found');

  const updates: MaintenanceLogUpdate = {
    updated_at: new Date().toISOString(),
  };
  if (status !== undefined) {
    updates.status = validateEnum(status, MAINTENANCE_STATUSES, 'status');
  }
  if (description !== undefined) updates.description = requireString(description, 'description');
  if (date !== undefined) updates.date = requireString(date, 'date');
  if (technician !== undefined) updates.technician = optionalString(technician) ?? null;
  if (cost !== undefined) updates.cost = optionalNonNegativeNumber(cost, 'cost') ?? 0;

  const { data, error } = await supabase
    .from('maintenance_logs')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw error;

  const joined = (existing as MaintenanceAssetJoin).assets;
  const assetMeta = Array.isArray(joined) ? joined[0] : joined;

  if (updates.status === 'Completed' && assetMeta?.status === 'Maintenance') {
    const { data: remainingPending } = await supabase
      .from('maintenance_logs')
      .select('id')
      .eq('asset_id', existing.asset_id)
      .eq('status', 'Pending')
      .limit(1);

    if (!remainingPending || remainingPending.length === 0) {
      const activeIds = await getActiveRentedAssetIds(supabase, tenantId, {
        assetIds: [existing.asset_id],
      });
      const nextStatus = activeIds.has(existing.asset_id) ? 'Rented' : 'Available';
      await supabase
        .from('assets')
        .update({ status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', existing.asset_id)
        .eq('tenant_id', tenantId);
    }
  }

  res.json(data);
});

export const deleteMaintenanceLog = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'maintenance log id');
  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('maintenance_logs')
    .select('id, assets!inner(tenant_id)')
    .eq('id', id)
    .eq('assets.tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Maintenance log not found');

  const { error } = await supabase.from('maintenance_logs').delete().eq('id', id);
  if (error) throw error;
  res.json({ message: 'Maintenance log deleted' });
});
