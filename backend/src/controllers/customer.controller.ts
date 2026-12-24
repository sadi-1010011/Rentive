import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { recordAuditLog } from '../services/audit.service';
import { getAdminClient } from '../services/supabase';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import { optionalString, requireString, requireUuid, validateEmail } from '../utils/validation';

type CustomerInsert = Database['public']['Tables']['customers']['Insert'];
type CustomerUpdate = Database['public']['Tables']['customers']['Update'];

export const getCustomers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const pagination = parsePagination(req.query as Record<string, unknown>, 12);

  if (!pagination) {
    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data);
    return;
  }

  let query = supabase
    .from('customers')
    .select('*', { count: 'exact' })
    .eq('tenant_id', tenantId);

  const tier = optionalString(req.query.tier);
  if (tier && tier !== 'All') {
    query = query.eq('tier', tier);
  }

  const kycStatus = optionalString(req.query.kyc_status);
  if (kycStatus && kycStatus !== 'All') {
    query = query.eq('kyc_status', kycStatus);
  }

  const search = sanitizeSearchQuery(req.query.search);
  if (search) {
    query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  const [listRes, totalRes, vipRes, verifiedRes] = await Promise.all([
    query.order('created_at', { ascending: false }).range(pagination.from, pagination.to),
    supabase.from('customers').select('id', { count: 'exact', head: true }).eq('tenant_id', tenantId),
    supabase
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('tier', 'VIP Gold'),
    supabase
      .from('customers')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('kyc_status', 'Verified'),
  ]);

  if (listRes.error) throw listRes.error;

  res.json({
    ...buildPaginatedResponse(listRes.data || [], listRes.count, pagination),
    summary: {
      total: totalRes.count ?? 0,
      vipCount: vipRes.count ?? 0,
      verifiedCount: verifiedRes.count ?? 0,
    },
  });
});

export const getCustomerById = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'customer id');
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Customer not found');
  res.json(data);
});

const CUSTOMER_TIERS = ['Standard', 'Premium', 'VIP Gold'] as const;

export const createCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { name, email, phone, tier, dob, avatar_url, address, notes, kyc_status, id_url, id_document_url } =
    req.body;

  const validatedName = requireString(name, 'Name');
  const validatedEmail = email ? validateEmail(email) : null;
  const resolvedTier =
    typeof tier === 'string' && (CUSTOMER_TIERS as readonly string[]).includes(tier)
      ? tier
      : 'Standard';

  const newCustomer: CustomerInsert = {
    tenant_id: tenantId,
    name: validatedName,
    email: validatedEmail,
    phone: optionalString(phone) ?? null,
    tier: resolvedTier,
    dob: optionalString(dob) ?? null,
    avatar_url: optionalString(avatar_url) ?? null,
    address: optionalString(address) ?? null,
    notes: optionalString(notes) ?? null,
    kyc_status: optionalString(kyc_status) || 'Pending',
  };

  const supabase = getAdminClient();
  const { data, error } = await supabase.from('customers').insert(newCustomer).select().single();
  if (error) throw error;

  const docUrl = optionalString(id_url) || optionalString(id_document_url);
  if (docUrl) {
    const { error: docError } = await supabase.from('customer_documents').insert({
      customer_id: data.id,
      tenant_id: tenantId,
      document_type: 'Identity Document',
      document_url: docUrl,
      verification_status: 'Pending',
    });

    if (docError) {
      process.stderr.write(`Failed to save customer document: ${docError.message}\n`);
    }
  }

  res.status(201).json(data);
});

export const updateCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'customer id');
  const { name, email, phone, tier, dob, avatar_url, address, notes, kyc_status } = req.body;

  const updates: CustomerUpdate = {
    updated_at: new Date().toISOString(),
  };
  if (name !== undefined) updates.name = requireString(name, 'Name');
  if (email !== undefined) updates.email = email ? validateEmail(email) : null;
  if (phone !== undefined) updates.phone = optionalString(phone) ?? null;
  if (tier !== undefined && (CUSTOMER_TIERS as readonly string[]).includes(tier)) {
    updates.tier = tier;
  }
  if (dob !== undefined) updates.dob = optionalString(dob) ?? null;
  if (avatar_url !== undefined) updates.avatar_url = optionalString(avatar_url) ?? null;
  if (address !== undefined) updates.address = optionalString(address) ?? null;
  if (notes !== undefined) updates.notes = optionalString(notes) ?? null;
  if (kyc_status !== undefined) updates.kyc_status = optionalString(kyc_status) ?? null;

  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from('customers')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Customer not found');
  res.json(data);
});

export const deleteCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const id = requireUuid(req.params.id, 'customer id');
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('customers')
    .delete()
    .eq('id', id)
    .eq('tenant_id', tenantId)
    .select('id')
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new HttpError(404, 'Customer not found');
  res.json({ message: 'Customer deleted successfully' });
});

// ─── Customer Documents (KYC) ──────────────────────────────────────────────────

const VERIFICATION_STATUSES = ['Pending', 'Verified', 'Rejected'] as const;

const SIGNED_DOCUMENT_URL_TTL_SECONDS = 60 * 5; // 5-minute expiring access

function isStoragePath(urlOrPath: string): boolean {
  return !/^https?:\/\//i.test(urlOrPath);
}

function isTenantOwnedStoragePath(urlOrPath: string, tenantId: string): boolean {
  return (
    urlOrPath.startsWith(`${tenantId}/`) &&
    !urlOrPath.includes('..') &&
    !urlOrPath.includes('\\')
  );
}

export const getCustomerDocuments = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const customerId = requireUuid(req.params.id, 'customer id');
  const supabase = getAdminClient();

  const { data: customer, error: custErr } = await supabase
    .from('customers')
    .select('id')
    .eq('id', customerId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (custErr) throw custErr;
  if (!customer) throw new HttpError(404, 'Customer not found');

  const { data: docs, error } = await supabase
    .from('customer_documents')
    .select('*')
    .eq('customer_id', customerId)
    .eq('tenant_id', tenantId)
    .order('uploaded_at', { ascending: false });

  if (error) throw error;

  const enriched = await Promise.all(
    (docs || []).map(async (doc) => {
      if (!doc.document_url || !isStoragePath(doc.document_url)) {
        return { ...doc, signed_url: doc.document_url };
      }
      if (!isTenantOwnedStoragePath(doc.document_url, tenantId)) {
        return { ...doc, signed_url: null };
      }
      const { data: signed } = await supabase.storage
        .from('customer-documents')
        .createSignedUrl(doc.document_url, SIGNED_DOCUMENT_URL_TTL_SECONDS);
      return { ...doc, signed_url: signed?.signedUrl ?? null };
    }),
  );

  if (enriched.length > 0 && !req.isDemo) {
    await recordAuditLog(supabase as never, {
      tenantId,
      actorUserId: tenantId,
      action: 'document_view',
      resourceType: 'customer_document',
      resourceId: customerId,
      metadata: { count: enriched.length },
    });
  }

  res.json(enriched);
});

export const addCustomerDocument = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const customerId = requireUuid(req.params.id, 'customer id');
  const { document_type, document_url } = req.body;

  const validUrl = requireString(document_url, 'document_url');
  if (isStoragePath(validUrl) && !isTenantOwnedStoragePath(validUrl, tenantId)) {
    throw new HttpError(403, 'Document path does not belong to this workspace.');
  }
  const validType = optionalString(document_type) || 'Identity Document';

  const supabase = getAdminClient();
  const { data: customer, error: custErr } = await supabase
    .from('customers')
    .select('id')
    .eq('id', customerId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (custErr) throw custErr;
  if (!customer) throw new HttpError(404, 'Customer not found');

  const { data, error } = await supabase
    .from('customer_documents')
    .insert({
      customer_id: customerId,
      tenant_id: tenantId,
      document_type: validType,
      document_url: validUrl,
      verification_status: 'Pending',
    })
    .select()
    .single();

  if (error) throw error;
  res.status(201).json(data);
});

export const updateCustomerDocumentStatus = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const tenantId = requireTenantId(req);
    const customerId = requireUuid(req.params.id, 'customer id');
    const docId = requireUuid(req.params.docId, 'document id');
    const { verification_status } = req.body;

    if (
      typeof verification_status !== 'string' ||
      !(VERIFICATION_STATUSES as readonly string[]).includes(verification_status)
    ) {
      throw new HttpError(400, 'verification_status must be Pending, Verified, or Rejected.');
    }

    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from('customer_documents')
      .update({ verification_status })
      .eq('id', docId)
      .eq('customer_id', customerId)
      .eq('tenant_id', tenantId)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new HttpError(404, 'Document not found');

    // Sync customer-level kyc_status when a document is verified
    if (verification_status === 'Verified') {
      await supabase
        .from('customers')
        .update({ kyc_status: 'Verified', updated_at: new Date().toISOString() })
        .eq('id', customerId)
        .eq('tenant_id', tenantId);
    }

    res.json(data);
  },
);

export const deleteCustomerDocument = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const customerId = requireUuid(req.params.id, 'customer id');
  const docId = requireUuid(req.params.docId, 'document id');
  const supabase = getAdminClient();

  const { data: existing, error: fetchErr } = await supabase
    .from('customer_documents')
    .select('id, document_url')
    .eq('id', docId)
    .eq('customer_id', customerId)
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (!existing) throw new HttpError(404, 'Document not found');

  if (existing.document_url && isStoragePath(existing.document_url)) {
    await supabase.storage.from('customer-documents').remove([existing.document_url]);
  }

  const { error } = await supabase
    .from('customer_documents')
    .delete()
    .eq('id', docId)
    .eq('tenant_id', tenantId);

  if (error) throw error;

  await recordAuditLog(supabase as never, {
    tenantId,
    actorUserId: tenantId,
    action: 'document_delete',
    resourceType: 'customer_document',
    resourceId: docId,
    metadata: { customerId },
  });

  res.json({ message: 'Document deleted successfully' });
});
