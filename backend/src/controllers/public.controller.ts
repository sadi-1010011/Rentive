import type { Request, Response } from 'express';
import { summarizePayments } from '../services/booking.service';
import { mintDemoSession } from '../services/demo.service';
import { escapeEmailHtml, getAdminAlertEmail, sendEmail } from '../services/email.service';
import { getAdminClient } from '../services/supabase';
import { asyncHandler, HttpError } from '../utils/httpError';
import { optionalString, requireString, validateEmail } from '../utils/validation';

const WAITLIST_PLATFORMS = ['android', 'ios', 'web', 'unknown'] as const;

export const createDemoSession = asyncHandler(async (_req: Request, res: Response) => {
  const session = await mintDemoSession();
  res.json(session);
});

export const submitWaitlist = asyncHandler(async (req: Request, res: Response) => {
  const email = validateEmail(req.body?.email);
  const rawPlatform = optionalString(req.body?.platform)?.toLowerCase() || 'unknown';
  const platform = (WAITLIST_PLATFORMS as readonly string[]).includes(rawPlatform)
    ? rawPlatform
    : 'unknown';
  const source = optionalString(req.body?.source) || 'landing_page';

  const supabase = getAdminClient();

  const { data: existing } = await supabase
    .from('waitlist_leads')
    .select('id')
    .ilike('email', email)
    .eq('platform', platform)
    .maybeSingle();

  if (!existing) {
    const { error } = await supabase.from('waitlist_leads').insert({
      email,
      platform,
      source,
    });
    if (error && error.code !== '23505') throw error;

    // Best-effort admin email notification via Resend
    await sendEmail({
      to: getAdminAlertEmail(),
      subject: `[Rentive] New ${platform.toUpperCase()} app waitlist signup`,
      html: `<p><strong>Email:</strong> ${escapeEmailHtml(email)}</p><p><strong>Platform:</strong> ${escapeEmailHtml(platform)}</p><p><strong>Source:</strong> ${escapeEmailHtml(source)}</p>`,
      replyTo: email,
    });
  }

  res.status(201).json({
    saved: true,
    alreadyJoined: Boolean(existing),
    message: 'You are on the early-link list.',
  });
});

export const submitContactInquiry = asyncHandler(async (req: Request, res: Response) => {
  const name = requireString(req.body?.name, 'Name');
  const email = validateEmail(req.body?.email);
  const phone = optionalString(req.body?.phone) ?? null;
  const businessType = optionalString(req.body?.business_type) ?? null;
  const topic = optionalString(req.body?.topic) || 'General';
  const message = requireString(req.body?.message, 'Message');

  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from('contact_inquiries')
    .insert({
      name,
      email,
      phone,
      business_type: businessType,
      topic,
      message,
    })
    .select('id')
    .single();

  if (error) throw error;

  const emailResult = await sendEmail({
    to: getAdminAlertEmail(),
    subject: `[Rentive Inquiry] ${topic} — ${name}`,
    replyTo: email,
    html: `
      <h2>New Contact Inquiry</h2>
      <p><strong>Name:</strong> ${escapeEmailHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeEmailHtml(email)}</p>
      <p><strong>Phone:</strong> ${escapeEmailHtml(phone || 'Not provided')}</p>
      <p><strong>Business Type:</strong> ${escapeEmailHtml(businessType || 'Not provided')}</p>
      <p><strong>Topic:</strong> ${escapeEmailHtml(topic)}</p>
      <hr />
      <p>${escapeEmailHtml(message).replace(/\n/g, '<br/>')}</p>
    `,
  });

  res.status(201).json({
    saved: true,
    id: data.id,
    emailSent: emailResult.sent,
    emailConfigured: emailResult.configured,
  });
});

export const getPublicInvoiceByToken = asyncHandler(async (req: Request, res: Response) => {
  const token = requireString(req.params.token, 'token');
  if (token.length < 12 || token.length > 128) {
    throw new HttpError(400, 'Invalid invoice token.');
  }

  const supabase = getAdminClient();
  const { data: booking, error } = await supabase
    .from('bookings')
    .select(
      'id, tenant_id, start_date, end_date, pickup_at, return_at, booking_timezone, is_legacy_migrated, pricing_days_snapshot, actual_handover_at, actual_return_at, status, total_amount, subtotal, discount, tax_amount, tax_rate, tax_name, tax_type, tax_mode, shop_state, shop_gstin, shop_name, shop_address, customer_state, place_of_supply, advance_paid, security_deposit, delivery_type, insurance_type, payment_method, created_at, customers(name, email, phone), booking_assets(assets(name, sku, daily_rate))',
    )
    .eq('share_token', token)
    .maybeSingle();

  if (error) throw error;
  if (!booking) {
    throw new HttpError(404, 'Invoice not found or link has expired.');
  }

  const [{ data: profile }, { data: payments, error: payErr }] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'business_name, business_address, business_state, business_email, sac_code, phone, currency, timezone, tax_id, tax_name, invoice_prefix, invoice_terms, logo_url, default_delivery_fee, insurance_basic_rate, insurance_premium_rate',
      )
      .eq('id', booking.tenant_id)
      .maybeSingle(),
    supabase
      .from('payments')
      .select('id, amount, kind, direction, reversal_of, method, paid_at, note, created_at')
      .eq('booking_id', booking.id)
      .eq('tenant_id', booking.tenant_id)
      .order('paid_at', { ascending: true }),
  ]);

  if (payErr) throw payErr;

  const ledgerEntries = payments || [];
  const ledger = summarizePayments(ledgerEntries);

  const prefix = profile?.invoice_prefix || 'INV';
  const invoiceNumber = `${prefix}-${booking.id.slice(0, 8).toUpperCase()}`;

  // Strip internal tenant_id from public response
  const { tenant_id: _omit, ...safeBooking } = booking;
  void _omit;

  res.json({
    invoiceNumber,
    booking: safeBooking,
    ledger,
    ledgerEntries,
    business: {
      name: profile?.business_name || 'Rentive',
      address: profile?.business_address || '',
      state: profile?.business_state || '',
      email: profile?.business_email || '',
      sacCode: profile?.sac_code || '',
      phone: profile?.phone || '',
      currency: profile?.currency || 'INR',
      timezone: profile?.timezone || 'Asia/Kolkata',
      taxId: profile?.tax_id || '',
      taxName: profile?.tax_name || 'GST',
      invoiceTerms: profile?.invoice_terms || '',
      logoUrl: profile?.logo_url || '',
      defaultDeliveryFee: Number(profile?.default_delivery_fee ?? 50),
      insuranceBasicRate: Number(profile?.insurance_basic_rate ?? 10),
      insurancePremiumRate: Number(profile?.insurance_premium_rate ?? 25),
    },
  });
});
