import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { getActiveRentedAssetIds } from '../services/assetStatus.service';
import { syncQuarantineOnMaintenanceComplete } from '../services/condition.service';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import { buildPaginatedResponse, parsePagination, sanitizeSearchQuery } from '../utils/pagination';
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
  const rawAssetId = optionalString(req.query.asset_id);
  const status = optionalString(req.query.status);
  const search = sanitizeSearchQuery(req.query.search);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 20);

  if (rawAssetId) {
    const assetId = requireUuid(rawAssetId, 'asset_id');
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

    if (status && status !== 'All') {
      query = query.eq('status', status);
    }

    const { data, count, error } = await query
      .order('date', { ascending: false })
      .range(pagination.from, pagination.to);

    if (error) throw error;
    res.json(buildPaginatedResponse(data || [], count, pagination));
    return;
  }

  // Global tenant-wide maintenance queue
  let matchingAssetIds: string[] | null = null;
  if (search) {
    const { data: matchedAssets } = await supabase
      .from('assets')
      .select('id')
      .eq('tenant_id', tenantId)
      .or(`name.ilike.%${search}%,sku.ilike.%${search}%`)
      .limit(100);
    matchingAssetIds = (matchedAssets || []).map((a) => a.id);
  }

  // Disambiguate FK because assets also holds quarantine_maintenance_log_id -> maintenance_logs(id)
  const baseSelect =
    '*, assets!maintenance_logs_asset_id_fkey!inner(id, name, sku, image_url, status, tenant_id)';

  if (!pagination) {
    let query = supabase
      .from('maintenance_logs')
      .select(baseSelect)
      .eq('assets.tenant_id', tenantId);

    if (status && status !== 'All') {
      query = query.eq('status', status);
    }
    if (search) {
      if (matchingAssetIds && matchingAssetIds.length > 0) {
        query = query.or(
          `description.ilike.%${search}%,technician.ilike.%${search}%,asset_id.in.(${matchingAssetIds.join(',')})`,
        );
      } else {
        query = query.or(`description.ilike.%${search}%,technician.ilike.%${search}%`);
      }
    }

    const { data, error } = await query.order('date', { ascending: false });
    if (error) throw error;
    res.json(data);
    return;
  }

  let query = supabase
    .from('maintenance_logs')
    .select(baseSelect, { count: 'exact' })
    .eq('assets.tenant_id', tenantId);

  if (status && status !== 'All') {
    query = query.eq('status', status);
  }
  if (search) {
    if (matchingAssetIds && matchingAssetIds.length > 0) {
      query = query.or(
        `description.ilike.%${search}%,technician.ilike.%${search}%,asset_id.in.(${matchingAssetIds.join(',')})`,
      );
    } else {
      query = query.or(`description.ilike.%${search}%,technician.ilike.%${search}%`);
    }
  }

  const { data, count, error } = await query
    .order('date', { ascending: false })
    .range(pagination.from, pagination.to);

  if (error) throw error;
  res.json(buildPaginatedResponse(data || [], count, pagination));
});

export const getMaintenanceSummary = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('maintenance_logs')
    .select('status, cost, date, assets!maintenance_logs_asset_id_fkey!inner(tenant_id)')
    .eq('assets.tenant_id', tenantId);

  if (error) throw error;

  let pendingCount = 0;
  let overdueCount = 0;
  let completedCount = 0;
  let totalSpend = 0;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  for (const row of data || []) {
    if (row.status === 'Completed') {
      completedCount += 1;
    } else {
      pendingCount += 1;
      const dateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(row.date || ''));
      const d = dateMatch
        ? new Date(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]))
        : new Date(row.date);
      if (!isNaN(d.getTime()) && d < todayStart) {
        overdueCount += 1;
      }
    }
    totalSpend += Number(row.cost ?? 0);
  }

  res.json({
    pendingCount,
    overdueCount,
    completedCount,
    totalSpend: Math.round(totalSpend * 100) / 100,
    totalCount: (data || []).length,
  });
});

export const createMaintenanceLog = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { asset_id, description, date, technician, cost, status, scheduled_start_at, scheduled_end_at } = req.body;

  const validatedAssetId = requireUuid(asset_id, 'asset_id');
  const validatedDescription = requireString(description, 'description');
  const validatedDate = requireString(date, 'date');
  const validatedStatus =
    status !== undefined ? validateEnum(status, MAINTENANCE_STATUSES, 'status') : 'Pending';

  let parsedSchedStart: string | null = null;
  let parsedSchedEnd: string | null = null;
  if (scheduled_start_at !== undefined && scheduled_start_at !== null && scheduled_start_at !== '') {
    const s = new Date(String(scheduled_start_at));
    if (isNaN(s.getTime())) throw new HttpError(400, 'Invalid scheduled_start_at datetime.');
    parsedSchedStart = s.toISOString();
  }
  if (scheduled_end_at !== undefined && scheduled_end_at !== null && scheduled_end_at !== '') {
    const e = new Date(String(scheduled_end_at));
    if (isNaN(e.getTime())) throw new HttpError(400, 'Invalid scheduled_end_at datetime.');
    parsedSchedEnd = e.toISOString();
  }
  if (parsedSchedStart && parsedSchedEnd && new Date(parsedSchedEnd) <= new Date(parsedSchedStart)) {
    throw new HttpError(400, 'scheduled_end_at must be strictly after scheduled_start_at.');
  }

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
    scheduled_start_at: parsedSchedStart,
    scheduled_end_at: parsedSchedEnd,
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
  const { status, description, date, technician, cost, scheduled_start_at, scheduled_end_at } = req.body;

  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('maintenance_logs')
    .select(
      'id, asset_id, scheduled_start_at, scheduled_end_at, assets!maintenance_logs_asset_id_fkey!inner(tenant_id, status)',
    )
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
  if (scheduled_start_at !== undefined) {
    if (scheduled_start_at === null || scheduled_start_at === '') updates.scheduled_start_at = null;
    else {
      const s = new Date(String(scheduled_start_at));
      if (isNaN(s.getTime())) throw new HttpError(400, 'Invalid scheduled_start_at datetime.');
      updates.scheduled_start_at = s.toISOString();
    }
  }
  if (scheduled_end_at !== undefined) {
    if (scheduled_end_at === null || scheduled_end_at === '') updates.scheduled_end_at = null;
    else {
      const e = new Date(String(scheduled_end_at));
      if (isNaN(e.getTime())) throw new HttpError(400, 'Invalid scheduled_end_at datetime.');
      updates.scheduled_end_at = e.toISOString();
    }
  }
  const effStart = updates.scheduled_start_at !== undefined ? updates.scheduled_start_at : existing.scheduled_start_at;
  const effEnd = updates.scheduled_end_at !== undefined ? updates.scheduled_end_at : existing.scheduled_end_at;
  if (effStart && effEnd && new Date(effEnd) <= new Date(effStart)) {
    throw new HttpError(400, 'scheduled_end_at must be strictly after scheduled_start_at.');
  }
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

  if (updates.status === 'Completed') {
    const { data: remainingPending } = await supabase
      .from('maintenance_logs')
      .select('id')
      .eq('asset_id', existing.asset_id)
      .eq('status', 'Pending')
      .limit(1);

    const remainingCount = (remainingPending || []).length;

    // Clear quarantine metadata whenever the linked quarantine log (or last pending log) completes
    await syncQuarantineOnMaintenanceComplete(
      supabase,
      tenantId,
      existing.asset_id,
      id,
      remainingCount,
    );

    if (assetMeta?.status === 'Maintenance' && remainingCount === 0) {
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
    .select('id, assets!maintenance_logs_asset_id_fkey!inner(tenant_id)')
    .eq('id', id)
    .eq('assets.tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Maintenance log not found');

  const { error } = await supabase.from('maintenance_logs').delete().eq('id', id);
  if (error) throw error;
  res.json({ message: 'Maintenance log deleted' });
});
