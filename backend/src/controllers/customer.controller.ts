import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import type { Database } from '../types/database.types';
import { asyncHandler, HttpError } from '../utils/httpError';
import { optionalString, requireString, requireUuid, validateEmail } from '../utils/validation';

type CustomerInsert = Database['public']['Tables']['customers']['Insert'];
type CustomerUpdate = Database['public']['Tables']['customers']['Update'];

export const getCustomers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  res.json(data);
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

export const createCustomer = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const { name, email, phone, kyc_status, id_url, id_document_url } = req.body;

  const validatedName = requireString(name, 'Name');
  const validatedEmail = email ? validateEmail(email) : null;

  const newCustomer: CustomerInsert = {
    tenant_id: tenantId,
    name: validatedName,
    email: validatedEmail,
    phone: optionalString(phone) ?? null,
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
  const { name, email, phone, kyc_status } = req.body;

  const updates: CustomerUpdate = {
    updated_at: new Date().toISOString(),
  };
  if (name !== undefined) updates.name = requireString(name, 'Name');
  if (email !== undefined) updates.email = email ? validateEmail(email) : null;
  if (phone !== undefined) updates.phone = optionalString(phone) ?? null;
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
