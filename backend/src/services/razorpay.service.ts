import crypto from 'node:crypto';

/**
 * Graceful Razorpay service (native fetch + Node crypto — zero bulky SDK dependencies).
 * Prices are stored strictly server-side in INR paise to prevent client tampering.
 */

export const PAID_PLANS = ['starter', 'growth', 'business'] as const;
export const BILLING_CYCLES = ['monthly', 'annual'] as const;

export type PaidPlanId = (typeof PAID_PLANS)[number];
export type BillingCycle = (typeof BILLING_CYCLES)[number];

/** Safe client-facing message when payments are unavailable — never exposes env vars or internals. */
export const PAYMENTS_UNAVAILABLE_MESSAGE =
  'Payments are temporarily unavailable. Please try again later.';

export const PLAN_CATALOG: Record<
  PaidPlanId,
  {
    name: string;
    assetLimit: number | null;
    monthlyInr: number;
    annualTotalInr: number;
  }
> = {
  starter: {
    name: 'Starter',
    assetLimit: 150,
    monthlyInr: 999,
    annualTotalInr: 799 * 12,
  },
  growth: {
    name: 'Growth',
    assetLimit: 1000,
    monthlyInr: 2499,
    annualTotalInr: 1999 * 12,
  },
  business: {
    name: 'Business',
    assetLimit: null,
    monthlyInr: 4999,
    annualTotalInr: 3999 * 12,
  },
};

export function isRazorpayConfigured(): boolean {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return Boolean(
    keyId && keySecret && !keyId.includes('placeholder') && !keySecret.includes('placeholder'),
  );
}

export function isRazorpayWebhookConfigured(): boolean {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  return Boolean(webhookSecret && !webhookSecret.includes('placeholder'));
}

export function getPlanAmountPaise(planId: PaidPlanId, billingCycle: BillingCycle): number {
  const plan = PLAN_CATALOG[planId];
  const amountInr = billingCycle === 'annual' ? plan.annualTotalInr : plan.monthlyInr;
  return amountInr * 100;
}

export async function createRazorpayOrder(params: {
  planId: PaidPlanId;
  billingCycle: BillingCycle;
  tenantId: string;
  receipt: string;
}): Promise<{ id: string; amount: number; currency: string; receipt: string; keyId: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID!;
  const keySecret = process.env.RAZORPAY_KEY_SECRET!;
  const amount = getPlanAmountPaise(params.planId, params.billingCycle);
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const receipt = params.receipt.slice(0, 40);

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: 'INR',
      receipt,
      notes: {
        tenant_id: params.tenantId,
        plan_id: params.planId,
        billing_cycle: params.billingCycle,
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Razorpay order creation failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  const order = (await response.json()) as {
    id: string;
    amount: number;
    currency: string;
    receipt?: string;
  };
  return {
    id: order.id,
    amount: order.amount,
    currency: order.currency,
    receipt: (order.receipt || receipt).slice(0, 40),
    keyId,
  };
}

export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret = process.env.RAZORPAY_KEY_SECRET || '',
): boolean {
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '',
): boolean {
  if (!webhookSecret || !rawBody || !signature) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildWebhookEventKey(
  eventIdHeader: string | undefined,
  eventType: string,
  entityId?: string | null,
): string {
  const trimmedHeader = (eventIdHeader || '').trim();
  if (trimmedHeader) {
    return trimmedHeader.slice(0, 200);
  }
  const safeType = (eventType || 'unknown').trim().slice(0, 80);
  const safeEntity = (entityId || 'unknown').trim().slice(0, 100);
  return `${safeType}:${safeEntity}`;
}

export interface RazorpayNotes {
  tenant_id?: string;
  plan_id?: string;
  billing_cycle?: string;
}

export interface CapturedPaymentEntity {
  id?: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status?: string;
  error_description?: string | null;
  notes?: RazorpayNotes;
}

export interface PendingSubscriptionExpectation {
  tenant_id?: string | null;
  pending_order_id?: string | null;
  pending_plan_id?: string | null;
  pending_billing_cycle?: string | null;
  pending_amount_paise?: number | null;
  pending_receipt_reference?: string | null;
}

export type CapturedPaymentValidationResult =
  | {
      valid: true;
      tenantId: string;
      planId: PaidPlanId;
      billingCycle: BillingCycle;
      amountPaise: number;
      currency: string;
    }
  | { valid: false; reason: string };

export function validateCapturedPayment(
  payment: CapturedPaymentEntity | undefined,
  expected?: PendingSubscriptionExpectation | null,
  orderNotes?: RazorpayNotes | null,
): CapturedPaymentValidationResult {
  if (!payment) {
    return { valid: false, reason: 'Missing payment entity' };
  }

  if (payment.status && payment.status !== 'captured') {
    return { valid: false, reason: `Payment status is not captured: ${payment.status}` };
  }

  const noteTenantId = payment.notes?.tenant_id?.trim() || orderNotes?.tenant_id?.trim() || '';
  const tenantId = noteTenantId || expected?.tenant_id?.trim() || '';
  if (!tenantId) {
    return { valid: false, reason: 'Missing tenant_id in payment notes' };
  }

  if (noteTenantId && expected?.tenant_id && noteTenantId !== expected.tenant_id) {
    return { valid: false, reason: 'Tenant mismatch against matched subscription order' };
  }

  const rawPlanId =
    payment.notes?.plan_id?.trim() ||
    orderNotes?.plan_id?.trim() ||
    expected?.pending_plan_id?.trim() ||
    '';
  if (!(PAID_PLANS as readonly string[]).includes(rawPlanId)) {
    return { valid: false, reason: `Unsupported plan_id: ${rawPlanId || 'empty'}` };
  }
  const planId = rawPlanId as PaidPlanId;

  const rawCycle =
    payment.notes?.billing_cycle?.trim() ||
    orderNotes?.billing_cycle?.trim() ||
    expected?.pending_billing_cycle?.trim() ||
    'monthly';
  if (!(BILLING_CYCLES as readonly string[]).includes(rawCycle)) {
    return { valid: false, reason: `Unsupported billing_cycle: ${rawCycle}` };
  }
  const billingCycle = rawCycle as BillingCycle;

  if (payment.currency !== 'INR') {
    return { valid: false, reason: `Unexpected currency: ${payment.currency || 'missing'}` };
  }

  const expectedAmount = getPlanAmountPaise(planId, billingCycle);
  if (typeof payment.amount !== 'number' || payment.amount !== expectedAmount) {
    return {
      valid: false,
      reason: `Amount mismatch: expected ${expectedAmount}, received ${String(payment.amount)}`,
    };
  }

  // If this payment corresponds to the tenant's currently tracked pending order, verify metadata agrees
  if (
    expected?.pending_order_id &&
    payment.order_id &&
    expected.pending_order_id === payment.order_id
  ) {
    if (expected.pending_plan_id && expected.pending_plan_id !== planId) {
      return { valid: false, reason: 'Plan does not match pending order' };
    }
    if (expected.pending_billing_cycle && expected.pending_billing_cycle !== billingCycle) {
      return { valid: false, reason: 'Billing cycle does not match pending order' };
    }
    if (
      typeof expected.pending_amount_paise === 'number' &&
      expected.pending_amount_paise !== payment.amount
    ) {
      return { valid: false, reason: 'Amount does not match pending order' };
    }
  }

  return {
    valid: true,
    tenantId,
    planId,
    billingCycle,
    amountPaise: expectedAmount,
    currency: payment.currency,
  };
}

export function resolveReceiptReference(params: {
  orderReceipt?: string | null;
  pendingReceipt?: string | null;
  orderId?: string | null;
  pendingOrderId?: string | null;
}): string | null {
  const fromOrder = params.orderReceipt?.trim();
  if (fromOrder) return fromOrder.slice(0, 80);

  if (
    params.pendingReceipt?.trim() &&
    params.orderId &&
    params.pendingOrderId &&
    params.orderId === params.pendingOrderId
  ) {
    return params.pendingReceipt.trim().slice(0, 80);
  }

  return null;
}

export function computePeriodStart(
  existing?: {
    status?: string | null;
    current_period_start?: string | null;
    current_period_end?: string | null;
  } | null,
  now = new Date(),
): string {
  const endMs = existing?.current_period_end ? Date.parse(existing.current_period_end) : Number.NaN;
  if (
    existing?.status === 'active' &&
    existing.current_period_start &&
    Number.isFinite(endMs) &&
    endMs > now.getTime()
  ) {
    return existing.current_period_start;
  }
  return now.toISOString();
}

export function computeNextPeriodEnd(
  billingCycle: BillingCycle,
  currentPeriodEnd?: string | null,
  now = new Date(),
): string {
  const existingMs = currentPeriodEnd ? Date.parse(currentPeriodEnd) : Number.NaN;
  const base = Number.isFinite(existingMs) && existingMs > now.getTime() ? new Date(existingMs) : new Date(now.getTime());
  if (billingCycle === 'annual') {
    base.setFullYear(base.getFullYear() + 1);
  } else {
    base.setMonth(base.getMonth() + 1);
  }
  return base.toISOString();
}

export function resolveEffectiveSubscriptionStatus(
  sub: {
    status: string;
    trial_ends_at?: string | null;
    current_period_end?: string | null;
  },
  now = new Date(),
): string {
  const nowMs = now.getTime();
  if (sub.status === 'trialing' && sub.trial_ends_at) {
    const trialEndMs = Date.parse(sub.trial_ends_at);
    if (Number.isFinite(trialEndMs) && trialEndMs < nowMs) {
      return 'expired';
    }
  }
  if (sub.status === 'active' && sub.current_period_end) {
    const periodEndMs = Date.parse(sub.current_period_end);
    if (Number.isFinite(periodEndMs) && periodEndMs < nowMs) {
      return 'expired';
    }
  }
  return sub.status;
}

const DEFAULT_FAILURE_REASON =
  'Your payment could not be completed. Please try again or use a different payment method.';

export function sanitizePaymentFailureReason(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return DEFAULT_FAILURE_REASON;
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned) return DEFAULT_FAILURE_REASON;
  if (/(razorpay_|secret|token|api[_ ]?key|process\.env|\.env|stack|sql|postgres)/i.test(cleaned)) {
    return DEFAULT_FAILURE_REASON;
  }
  return cleaned.slice(0, 160);
}
