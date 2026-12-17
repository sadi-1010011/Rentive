import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { asyncHandler, HttpError } from '../utils/httpError';
import { requireUuid } from '../utils/validation';

export const getNotifications = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  res.json(data);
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
