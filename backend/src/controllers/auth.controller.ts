import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { recordAuditLog } from '../services/audit.service';
import { sanitizeDemoProfileResponse } from '../services/demo.service';
import {
  buildWorkspaceExportBundle,
  serializeWorkspaceExportToCsv,
} from '../services/export.service';
import { validateIanaTimezoneInput } from '../utils/bookingTime';
import { getAdminClient } from '../services/supabase';
import type { Database } from '../types/database.types';
import { validateCanonicalIndianState, validateSacCode, validateTaxId } from '../utils/gst';
import { asyncHandler, HttpError } from '../utils/httpError';
import { optionalNonNegativeNumber, optionalString, validateEmail } from '../utils/validation';

export const getMe = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (req.isDemo) {
    res.json({
      message: 'Authentication successful',
      user: {
        id: req.user?.id,
        isDemo: true,
      },
    });
    return;
  }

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

  if (req.isDemo) {
    res.json(sanitizeDemoProfileResponse(data));
    return;
  }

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
    businessState,
    businessEmail,
    sacCode,
    invoicePrefix,
    invoiceTerms,
    logoUrl,
    defaultDeliveryFee,
    defaultSecurityDeposit,
    insuranceBasicRate,
    insurancePremiumRate,
  } = req.body;

  const adminSupabase = getAdminClient();

  const authUpdates: { email?: string; user_metadata?: { full_name?: string } } = {};
  if (name !== undefined) {
    authUpdates.user_metadata = { full_name: optionalString(name) };
  }
  if (email !== undefined && email !== req.user?.email) {
    authUpdates.email = validateEmail(email);
  }
  if (Object.keys(authUpdates).length > 0) {
    const { error: authError } = await adminSupabase.auth.admin.updateUserById(userId, authUpdates);
    if (authError) {
      throw new HttpError(400, authError.message);
    }
  }

  // Only assign fields explicitly supplied so partial updates never null out omitted columns.
  const profileUpdates: Database['public']['Tables']['profiles']['Update'] = {
    updated_at: new Date().toISOString(),
  };

  if (name !== undefined) profileUpdates.full_name = optionalString(name) ?? null;
  if (phone !== undefined) profileUpdates.phone = optionalString(phone) ?? null;
  if (company !== undefined) profileUpdates.business_name = optionalString(company) ?? '';
  if (currency !== undefined) profileUpdates.currency = optionalString(currency) ?? null;
  if (timezone !== undefined) {
    profileUpdates.timezone = validateIanaTimezoneInput(timezone, 'timezone');
  }
  if (notifications !== undefined) profileUpdates.preferences = notifications ?? null;
  if (avatarUrl !== undefined) {
    const trimmedAvatar = optionalString(avatarUrl);
    profileUpdates.avatar_url = trimmedAvatar ? trimmedAvatar : null;
  }

  if (taxEnabled !== undefined) profileUpdates.tax_enabled = Boolean(taxEnabled);
  if (taxName !== undefined) profileUpdates.tax_name = optionalString(taxName) || 'GST';
  if (taxRate !== undefined) {
    const rate = optionalNonNegativeNumber(taxRate, 'taxRate') ?? 0;
    if (rate > 100) throw new HttpError(400, 'taxRate must be between 0 and 100');
    profileUpdates.tax_rate = rate;
  }
  if (taxId !== undefined) profileUpdates.tax_id = validateTaxId(taxId);
  if (businessAddress !== undefined) {
    profileUpdates.business_address = optionalString(businessAddress) ?? null;
  }
  if (businessState !== undefined) {
    profileUpdates.business_state = validateCanonicalIndianState(businessState, 'businessState');
  }
  if (businessEmail !== undefined) {
    const trimmedBizEmail = optionalString(businessEmail);
    profileUpdates.business_email = trimmedBizEmail
      ? validateEmail(trimmedBizEmail, 'businessEmail')
      : null;
  }
  if (sacCode !== undefined) {
    profileUpdates.sac_code = validateSacCode(sacCode);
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

export const exportWorkspaceData = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (req.isDemo) {
    throw new HttpError(403, 'Workspace data export is disabled in demo mode.');
  }

  // Always scope strictly to the authenticated tenant — ignore any query param tenant_id/id.
  const tenantId = requireTenantId(req);
  const rawFormat = String(req.query.format ?? 'json').toLowerCase();
  const format = rawFormat === 'csv' ? 'csv' : rawFormat === 'json' ? 'json' : null;
  if (!format) {
    throw new HttpError(400, 'format must be "json" or "csv".');
  }

  const adminSupabase = getAdminClient();
  const [profileRes, categoriesRes, assetsRes, customersRes, bookingsRes, paymentsRes, maintenanceRes] =
    await Promise.all([
      adminSupabase
        .from('profiles')
        .select('invoice_prefix')
        .eq('id', tenantId)
        .maybeSingle(),
      adminSupabase
        .from('categories')
        .select('id, name, image_url, created_at')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false }),
      adminSupabase
        .from('assets')
        .select('id, name, sku, category_id, daily_rate, replacement_value, health_score, status, created_at')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false }),
      adminSupabase
        .from('customers')
        .select('id, name, email, phone, dob, address, tier, kyc_status, notes, created_at')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false }),
      adminSupabase
        .from('bookings')
        .select('id, customer_id, start_date, end_date, pickup_at, return_at, booking_timezone, is_legacy_migrated, pricing_days_snapshot, actual_handover_at, actual_return_at, status, subtotal, discount, tax_name, tax_rate, tax_amount, tax_type, tax_mode, shop_state, shop_gstin, shop_name, shop_address, customer_state, total_amount, place_of_supply, delivery_type, insurance_type, payment_method, notes, created_at')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false }),
      adminSupabase
        .from('payments')
        .select('id, booking_id, amount, kind, direction, reversal_of, method, paid_at, note, created_at')
        .eq('tenant_id', tenantId)
        .order('paid_at', { ascending: false }),
      adminSupabase
        .from('maintenance_logs')
        .select(
          'id, asset_id, description, technician, cost, date, scheduled_start_at, scheduled_end_at, status, created_at, assets!maintenance_logs_asset_id_fkey!inner(tenant_id)',
        )
        .eq('assets.tenant_id', tenantId)
        .order('date', { ascending: false }),
    ]);

  if (profileRes.error) throw profileRes.error;
  if (categoriesRes.error) throw categoriesRes.error;
  if (assetsRes.error) throw assetsRes.error;
  if (customersRes.error) throw customersRes.error;
  if (bookingsRes.error) throw bookingsRes.error;
  if (paymentsRes.error) throw paymentsRes.error;
  if (maintenanceRes.error) throw maintenanceRes.error;

  const cleanMaintenanceLogs = (maintenanceRes.data || []).map((row) => {
    const { assets: _omitAssetJoin, ...rest } = row as Record<string, unknown>;
    void _omitAssetJoin;
    return rest;
  });

  const bundle = buildWorkspaceExportBundle({
    tenantId,
    invoicePrefix: profileRes.data?.invoice_prefix,
    categories: (categoriesRes.data || []) as Record<string, unknown>[],
    assets: (assetsRes.data || []) as Record<string, unknown>[],
    customers: (customersRes.data || []) as Record<string, unknown>[],
    bookings: (bookingsRes.data || []) as Record<string, unknown>[],
    payments: (paymentsRes.data || []) as Record<string, unknown>[],
    maintenanceLogs: cleanMaintenanceLogs,
  });

  await recordAuditLog(adminSupabase as never, {
    tenantId,
    actorUserId: tenantId,
    action: 'workspace_export',
    resourceType: 'workspace',
    resourceId: tenantId,
    metadata: {
      format,
      counts: {
        categories: bundle.categories.length,
        assets: bundle.assets.length,
        customers: bundle.customers.length,
        bookings: bundle.bookings.length,
        payments: bundle.payments.length,
        maintenanceLogs: bundle.maintenanceLogs.length,
        invoices: bundle.invoices.length,
      },
    },
  });

  const dateStamp = bundle.exportedAt.slice(0, 10);
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="rentive-export-${dateStamp}.csv"`,
    );
    res.send(serializeWorkspaceExportToCsv(bundle));
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="rentive-export-${dateStamp}.json"`,
  );
  res.send(JSON.stringify(bundle, null, 2));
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
  // Remove condition photo payment links and private condition photos BEFORE bookings/assets/payments
  // (satisfies prevent_linked_condition_photo_delete trigger cleanly)
  const { data: tenantConditionPhotos } = await adminSupabase
    .from('booking_condition_photos')
    .select('storage_path')
    .eq('tenant_id', userId);
  const conditionPhotoPaths = (tenantConditionPhotos || [])
    .map((p) => p.storage_path)
    .filter((u): u is string => Boolean(u && !/^https?:\/\//i.test(u)));
  if (conditionPhotoPaths.length > 0) {
    await adminSupabase.storage.from('condition-photos').remove(conditionPhotoPaths).catch(() => {});
  }
  await adminSupabase.from('condition_photo_payment_links').delete().eq('tenant_id', userId);
  await adminSupabase.from('booking_condition_photos').delete().eq('tenant_id', userId);
  await adminSupabase.from('booking_condition_events').delete().eq('tenant_id', userId);
  if (assetIds.length > 0) {
    await adminSupabase.from('maintenance_logs').delete().in('asset_id', assetIds);
  }
  if (bookingIds.length > 0) {
    await adminSupabase.from('payments').delete().in('booking_id', bookingIds);
    await adminSupabase.from('booking_assets').delete().in('booking_id', bookingIds);
  }
  await adminSupabase.from('bookings').delete().eq('tenant_id', userId);
  const { data: tenantDocs } = await adminSupabase
    .from('customer_documents')
    .select('document_url')
    .eq('tenant_id', userId);
  const docPaths = (tenantDocs || [])
    .map((d) => d.document_url)
    .filter((u): u is string => Boolean(u && !/^https?:\/\//i.test(u)));
  if (docPaths.length > 0) {
    await adminSupabase.storage.from('customer-documents').remove(docPaths).catch(() => {});
  }
  await adminSupabase.from('customer_documents').delete().eq('tenant_id', userId);
  await adminSupabase.from('customers').delete().eq('tenant_id', userId);
  await adminSupabase.from('assets').delete().eq('tenant_id', userId);
  await adminSupabase.from('categories').delete().eq('tenant_id', userId);
  await recordAuditLog(adminSupabase as never, {
    tenantId: userId,
    actorUserId: userId,
    action: 'account_delete',
    resourceType: 'account',
    resourceId: userId,
    metadata: {
      assetsDeleted: assetIds.length,
      bookingsDeleted: bookingIds.length,
      documentsDeleted: docPaths.length,
    },
  });
  await adminSupabase.from('profiles').delete().eq('id', userId);

  const { error: deleteAuthErr } = await adminSupabase.auth.admin.deleteUser(userId);
  if (deleteAuthErr) {
    throw new HttpError(500, `Failed to delete auth account: ${deleteAuthErr.message}`);
  }

  res.json({ message: 'Account and associated workspace data permanently deleted.' });
});
