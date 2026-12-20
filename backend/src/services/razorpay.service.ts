import crypto from 'node:crypto';

/**
 * Graceful Razorpay service (native fetch + Node crypto — zero bulky SDK dependencies).
 * Prices are stored strictly server-side in INR paise to prevent client tampering.
 */

export type PaidPlanId = 'starter' | 'growth' | 'business';
export type BillingCycle = 'monthly' | 'annual';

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
}): Promise<{ id: string; amount: number; currency: string; keyId: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID!;
  const keySecret = process.env.RAZORPAY_KEY_SECRET!;
  const amount = getPlanAmountPaise(params.planId, params.billingCycle);
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: 'INR',
      receipt: params.receipt.slice(0, 40),
      notes: {
        tenant_id: params.tenantId,
        plan_id: params.planId,
        billing_cycle: params.billingCycle,
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Razorpay order creation failed (${response.status}): ${errText.slice(0, 200)}`);
  }

  const order = (await response.json()) as { id: string; amount: number; currency: string };
  return { id: order.id, amount: order.amount, currency: order.currency, keyId };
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
