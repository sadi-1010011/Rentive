import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import { optionalNonNegativeNumber, optionalString, validateEmail } from '../utils/validation';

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
  const {
    name,
    email,
    phone,
    company,
    currency,
    timezone,
    notifications,
    avatarUrl,
    taxEnabled,
    taxName,
    taxRate,
    taxId,
    businessAddress,
    invoicePrefix,
    invoiceTerms,
    logoUrl,
    defaultDeliveryFee,
    defaultSecurityDeposit,
    insuranceBasicRate,
    insurancePremiumRate,
  } = req.body;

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
  const profileUpdates: Database['public']['Tables']['profiles']['Update'] = {
    full_name: optionalString(name) ?? null,
    phone: optionalString(phone) ?? null,
    business_name: optionalString(company) ?? '',
    currency: optionalString(currency) ?? null,
    timezone: optionalString(timezone) ?? null,
    preferences: notifications ?? null,
    avatar_url: trimmedAvatar ? trimmedAvatar : null,
    updated_at: new Date().toISOString(),
  };

  if (taxEnabled !== undefined) profileUpdates.tax_enabled = Boolean(taxEnabled);
  if (taxName !== undefined) profileUpdates.tax_name = optionalString(taxName) || 'GST';
  if (taxRate !== undefined) {
    const rate = optionalNonNegativeNumber(taxRate, 'taxRate') ?? 0;
    if (rate > 100) throw new HttpError(400, 'taxRate must be between 0 and 100');
    profileUpdates.tax_rate = rate;
  }
  if (taxId !== undefined) profileUpdates.tax_id = optionalString(taxId) ?? null;
  if (businessAddress !== undefined) {
    profileUpdates.business_address = optionalString(businessAddress) ?? null;
  }
  if (invoicePrefix !== undefined) {
    profileUpdates.invoice_prefix = optionalString(invoicePrefix) || 'INV';
  }
  if (invoiceTerms !== undefined) {
    profileUpdates.invoice_terms = optionalString(invoiceTerms) ?? null;
  }
  if (logoUrl !== undefined) {
    const trimmedLogo = optionalString(logoUrl);
    profileUpdates.logo_url = trimmedLogo ? trimmedLogo : null;
  }
  if (defaultDeliveryFee !== undefined) {
    profileUpdates.default_delivery_fee =
      optionalNonNegativeNumber(defaultDeliveryFee, 'defaultDeliveryFee') ?? 50;
  }
  if (defaultSecurityDeposit !== undefined) {
    profileUpdates.default_security_deposit =
      optionalNonNegativeNumber(defaultSecurityDeposit, 'defaultSecurityDeposit') ?? 500;
  }
  if (insuranceBasicRate !== undefined) {
    profileUpdates.insurance_basic_rate =
      optionalNonNegativeNumber(insuranceBasicRate, 'insuranceBasicRate') ?? 10;
  }
  if (insurancePremiumRate !== undefined) {
    profileUpdates.insurance_premium_rate =
      optionalNonNegativeNumber(insurancePremiumRate, 'insurancePremiumRate') ?? 25;
  }

  const { error: profileError } = await adminSupabase
    .from('profiles')
    .update(profileUpdates)
    .eq('id', userId);

  if (profileError) {
    throw new HttpError(400, profileError.message);
  }

  res.json({ message: 'Profile updated successfully' });
});

export const deleteAccount = asyncHandler(async (req: AuthRequest, res: Response) => {
  const userId = requireTenantId(req);
  const { confirmation } = req.body ?? {};

  if (confirmation !== 'DELETE') {
    throw new HttpError(400, 'Confirmation text must equal DELETE to permanently remove account.');
  }

  const adminSupabase = getAdminClient();

  // Delete dependent tenant data in foreign-key-safe order
  const { data: tenantAssets } = await adminSupabase
    .from('assets')
    .select('id')
    .eq('tenant_id', userId);
  const assetIds = (tenantAssets || []).map((a) => a.id);

  const { data: tenantBookings } = await adminSupabase
    .from('bookings')
    .select('id')
    .eq('tenant_id', userId);
  const bookingIds = (tenantBookings || []).map((b) => b.id);

  await adminSupabase.from('notifications').delete().eq('tenant_id', userId);
  if (assetIds.length > 0) {
    await adminSupabase.from('maintenance_logs').delete().in('asset_id', assetIds);
  }
  if (bookingIds.length > 0) {
    await adminSupabase.from('payments').delete().in('booking_id', bookingIds);
    await adminSupabase.from('booking_assets').delete().in('booking_id', bookingIds);
  }
  await adminSupabase.from('bookings').delete().eq('tenant_id', userId);
  await adminSupabase.from('customer_documents').delete().eq('tenant_id', userId);
  await adminSupabase.from('customers').delete().eq('tenant_id', userId);
  await adminSupabase.from('assets').delete().eq('tenant_id', userId);
  await adminSupabase.from('categories').delete().eq('tenant_id', userId);
  await adminSupabase.from('profiles').delete().eq('id', userId);

  const { error: deleteAuthErr } = await adminSupabase.auth.admin.deleteUser(userId);
  if (deleteAuthErr) {
    throw new HttpError(500, `Failed to delete auth account: ${deleteAuthErr.message}`);
  }

  res.json({ message: 'Account and associated workspace data permanently deleted.' });
});
