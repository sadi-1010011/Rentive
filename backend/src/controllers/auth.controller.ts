import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { asyncHandler, HttpError } from '../utils/httpError';
import { optionalString, validateEmail } from '../utils/validation';

export const getMe = asyncHandler(async (req: AuthRequest, res: Response) => {
  res.json({
    message: 'Authentication successful',
    user: req.user,
  });
});

export const getProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = requireTenantId(req);
  const adminSupabase = getAdminClient();

  const { data, error } = await adminSupabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  res.json(data);
});

export const updateProfile = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = requireTenantId(req);
  const { name, email, phone, company, currency, timezone, notifications, avatarUrl } = req.body;

  const adminSupabase = getAdminClient();

  const authUpdates: { email?: string; user_metadata: { full_name?: string } } = {
    user_metadata: { full_name: optionalString(name) },
  };
  if (email !== undefined && email !== req.user?.email) {
    authUpdates.email = validateEmail(email);
  }

  const { error: authError } = await adminSupabase.auth.admin.updateUserById(userId, authUpdates);
  if (authError) {
    throw new HttpError(400, authError.message);
  }

  const trimmedAvatar = optionalString(avatarUrl);
  const { error: profileError } = await adminSupabase
    .from('profiles')
    .update({
      full_name: optionalString(name) ?? null,
      phone: optionalString(phone) ?? null,
      business_name: optionalString(company) ?? '',
      currency: optionalString(currency) ?? null,
      timezone: optionalString(timezone) ?? null,
      preferences: notifications ?? null,
      avatar_url: trimmedAvatar ? trimmedAvatar : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (profileError) {
    throw new HttpError(400, profileError.message);
  }

  res.json({ message: 'Profile updated successfully' });
});
