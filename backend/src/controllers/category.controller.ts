import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import { optionalString, requireString, requireUuid } from '../utils/validation';
import { validateChecklistTemplate } from '../utils/conditionChecklists';

type CategoryInsert = Database['public']['Tables']['categories']['Insert'];
type CategoryUpdate = Database['public']['Tables']['categories']['Update'];

export const getCategories = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 12);

  if (!pagination) {
    const { data, error } = await supabase
      .from('categories')
      .select('*, assets(count)')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
    return;
  }

  let query = supabase
    .from('categories')
    .select('*, assets(count)', { count: 'exact' })
    .eq('tenant_id', tenantId);

  const search = sanitizeSearchQuery(req.query.search);
  if (search) {
    query = query.ilike('name', `%${search}%`);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(pagination.from, pagination.to);

  if (error) throw error;
  res.json(buildPaginatedResponse(data || [], count, pagination));
});

export const createCategory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { name, image_url, checklist_template } = req.body;
  const validatedName = requireString(name, 'Name');
  const validatedTemplate =
    checklist_template !== undefined ? validateChecklistTemplate(checklist_template) : null;

  const newCategory: CategoryInsert = {
    tenant_id: tenantId,
    name: validatedName,
    image_url: optionalString(image_url) ?? null,
    ...(checklist_template !== undefined
      ? { checklist_template: validatedTemplate as never }
      : {}),
  };

  const supabase = getAdminClient();
  const { data, error } = await supabase.from('categories').insert(newCategory).select().single();

  if (error) throw error;
  res.status(201).json(data);
});

export const updateCategory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'category id');
  const { name, image_url, checklist_template } = req.body;

  const updates: CategoryUpdate = {
    updated_at: new Date().toISOString(),
  };
  if (name !== undefined) updates.name = requireString(name, 'Name');
  if (image_url !== undefined) updates.image_url = optionalString(image_url) ?? null;
  if (checklist_template !== undefined) {
    updates.checklist_template = validateChecklistTemplate(checklist_template) as never;
  }

  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from('categories')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Category not found');
  res.json(data);
});

export const deleteCategory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'category id');
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Category not found');
  res.json({ message: 'Category deleted successfully' });
});
