import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { asyncHandler, HttpError } from '../utils/httpError';
import { buildPaginatedResponse, parsePagination } from '../utils/pagination';
import { requireUuid } from '../utils/validation';

export const getUnreadNotificationCount = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('is_read', false);

  if (error) throw error;
  res.json({ count: count ?? 0 });
});

export const getNotifications = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 20);
  const unreadOnly = req.query.unread_only === 'true';

  if (!pagination) {
    let query = supabase.from('notifications').select('*').eq('tenant_id', tenantId);
    if (unreadOnly) query = query.eq('is_read', false);
    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
    return;
  }

  let query = supabase
    .from('notifications')
    .select('*', { count: 'exact' })
    .eq('tenant_id', tenantId);

  if (unreadOnly) {
    query = query.eq('is_read', false);
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(pagination.from, pagination.to);

  if (error) throw error;
  res.json(buildPaginatedResponse(data || [], count, pagination));
});

export const markAsRead = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { id } = req.params;
  const supabase = getAdminClient();

  if (id === 'all') {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('tenant_id', tenantId)
      .eq('is_read', false);

    if (error) throw error;
    res.json({ success: true });
    return;
  }

  const notificationId = requireUuid(id, 'notification id');
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Notification not found');
  res.json({ success: true });
});
