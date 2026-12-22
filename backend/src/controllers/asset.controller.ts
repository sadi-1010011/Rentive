import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient, TypedSupabaseClient } from '../services/supabase';
import { checkAssetDeletion, reconcileAssetStatuses } from '../services/assetStatus.service';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import {
  optionalNonNegativeNumber,
  optionalString,
  requireString,
  requireUuid,
  validateEnum,
} from '../utils/validation';

type AssetInsert = Database['public']['Tables']['assets']['Insert'];
type AssetUpdate = Database['public']['Tables']['assets']['Update'];

const ASSET_STATUSES = ['Available', 'Rented', 'Maintenance', 'Archived'] as const;

async function verifyCategoryOwnership(
  supabase: TypedSupabaseClient,
  tenantId: string,
  categoryId: string,
): Promise<void> {
  const validId = requireUuid(categoryId, 'category_id');
  const { data, error } = await supabase
    .from('categories')
    .select('id')
    .eq('id', validId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new HttpError(400, 'Selected category was not found');
  }
}

export const getAssets = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 12);

  if (!pagination) {
    const { data, error } = await supabase
      .from('assets')
      .select('*, categories(name)')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const reconciled = await reconcileAssetStatuses(supabase, tenantId, data || []);
    res.json(reconciled);
    return;
  }

  let query = supabase
    .from('assets')
    .select('*, categories(name)', { count: 'exact' })
    .eq('tenant_id', tenantId);

  const categoryId = optionalString(req.query.category_id);
  if (categoryId) {
    query = query.eq('category_id', requireUuid(categoryId, 'category_id'));
  }

  const status = optionalString(req.query.status);
  if (status && status !== 'All') {
    query = query.eq('status', status);
  }

  const search = sanitizeSearchQuery(req.query.search);
  if (search) {
    query = query.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(pagination.from, pagination.to);

  if (error) throw error;

  const reconciled = await reconcileAssetStatuses(supabase, tenantId, data || []);
  res.json(buildPaginatedResponse(reconciled, count, pagination));
});

export const getAssetById = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'asset id');
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('assets')
    .select('*, categories(name)')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Asset not found');

  const [reconciled] = await reconcileAssetStatuses(supabase, tenantId, [data]);
  res.json(reconciled);
});

export const createAsset = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { name, sku, category_id, daily_rate, replacement_value, image_url, status } = req.body;

  const validatedName = requireString(name, 'Name');
  const validatedSku = requireString(sku, 'SKU');
  const validatedRate = optionalNonNegativeNumber(daily_rate, 'daily_rate') ?? 0;
  const validatedReplacement =
    optionalNonNegativeNumber(replacement_value, 'replacement_value') ?? 0;
  const validatedStatus =
    status !== undefined ? validateEnum(status, ASSET_STATUSES, 'status') : 'Available';

  const supabase = getAdminClient();
  if (category_id) {
    await verifyCategoryOwnership(supabase, tenantId, category_id);
  }

  const newAsset: AssetInsert = {
    tenant_id: tenantId,
    name: validatedName,
    sku: validatedSku,
    category_id: category_id || null,
    daily_rate: validatedRate,
    replacement_value: validatedReplacement,
    image_url: optionalString(image_url) ?? null,
    status: validatedStatus,
    health_score: 100,
  };

  const { data, error } = await supabase.from('assets').insert(newAsset).select().single();
  if (error) throw error;
  res.status(201).json(data);
});

export const updateAsset = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'asset id');
  const { name, sku, category_id, daily_rate, replacement_value, image_url, status, health_score } =
    req.body;

  const supabase = getAdminClient();
  if (category_id) {
    await verifyCategoryOwnership(supabase, tenantId, category_id);
  }

  const updates: AssetUpdate = {
    updated_at: new Date().toISOString(),
  };
  if (name !== undefined) updates.name = requireString(name, 'Name');
  if (sku !== undefined) updates.sku = requireString(sku, 'SKU');
  if (category_id !== undefined) updates.category_id = category_id || null;
  if (daily_rate !== undefined) {
    updates.daily_rate = optionalNonNegativeNumber(daily_rate, 'daily_rate') ?? 0;
  }
  if (replacement_value !== undefined) {
    updates.replacement_value =
      optionalNonNegativeNumber(replacement_value, 'replacement_value') ?? 0;
  }
  if (image_url !== undefined) updates.image_url = optionalString(image_url) ?? null;
  if (status !== undefined) updates.status = validateEnum(status, ASSET_STATUSES, 'status');
  if (health_score !== undefined) {
    updates.health_score = optionalNonNegativeNumber(health_score, 'health_score') ?? 100;
  }

  const { data, error } = await supabase
    .from('assets')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Asset not found');
  res.json(data);
});

export const getAssetDeletionCheck = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'asset id');
  const supabase = getAdminClient();

  const { data: asset, error: assetErr } = await supabase
    .from('assets')
    .select('id, name, status')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (assetErr) throw assetErr;
  if (!asset) throw new HttpError(404, 'Asset not found');

  const check = await checkAssetDeletion(supabase, tenantId, asset.id, asset.name);
  res.json({
    assetId: asset.id,
    assetName: asset.name,
    status: asset.status,
    ...check,
    canArchive: asset.status !== 'Archived',
  });
});

export const deleteAsset = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'asset id');
  const supabase = getAdminClient();

  const { data: asset, error: assetErr } = await supabase
    .from('assets')
    .select('id, name, status')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (assetErr) throw assetErr;
  if (!asset) throw new HttpError(404, 'Asset not found');

  const check = await checkAssetDeletion(supabase, tenantId, asset.id, asset.name);
  if (!check.canDelete) {
    res.status(409).json({
      error: check.message,
      code: 'ASSET_DELETE_BLOCKED',
      canArchive: asset.status !== 'Archived',
      blockingBookings: check.blockingBookings,
      blockingMaintenance: check.blockingMaintenance,
    });
    return;
  }

  const { data, error } = await supabase
    .from('assets')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Asset not found');
  res.json({ message: 'Asset deleted successfully' });
});
