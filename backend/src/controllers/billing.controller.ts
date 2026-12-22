import type { Request, Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { formatDate } from '../utils/format';
import {
  PLAN_CATALOG,
  createRazorpayOrder,
  getPlanAmountPaise,
  isRazorpayConfigured,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  type BillingCycle,
  type PaidPlanId,
} from '../services/razorpay.service';
import { asyncHandler, HttpError } from '../utils/httpError';
import { requireString, validateEnum } from '../utils/validation';

const PAID_PLANS = ['starter', 'growth', 'business'] as const;
const BILLING_CYCLES = ['monthly', 'annual'] as const;

function computePeriodEnd(billingCycle: BillingCycle): string {
  const d = new Date();
  if (billingCycle === 'annual') {
    d.setFullYear(d.getFullYear() + 1);
  } else {
    d.setMonth(d.getMonth() + 1);
  }
  return d.toISOString();
}

export const getSubscription = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  const { data: existingSub, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;

  let sub = existingSub;

  // Auto-initialize a 14-day free trial row for new workspaces
  if (!sub) {
    const trialEnds = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const { data: created, error: createErr } = await supabase
      .from('subscriptions')
      .insert({
        tenant_id: tenantId,
        plan_id: 'trial',
        billing_cycle: 'monthly',
        status: 'trialing',
        trial_ends_at: trialEnds,
      })
      .select()
      .single();

    if (createErr) throw createErr;
    sub = created;
  }

  const { count: assetCount } = await supabase
    .from('assets')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId);

  const assetLimit =
    sub.plan_id === 'starter'
      ? PLAN_CATALOG.starter.assetLimit
      : sub.plan_id === 'growth'
        ? PLAN_CATALOG.growth.assetLimit
        : null;

  res.json({
    subscription: sub,
    usage: {
      assets: assetCount ?? 0,
      assetLimit,
    },
    razorpayConfigured: isRazorpayConfigured(),
    plans: PLAN_CATALOG,
  });
});

export const createCheckoutOrder = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const planId = validateEnum(req.body?.plan_id, PAID_PLANS, 'plan_id') as PaidPlanId;
  const billingCycle = validateEnum(
    req.body?.billing_cycle ?? 'monthly',
    BILLING_CYCLES,
    'billing_cycle',
  ) as BillingCycle;

  if (!isRazorpayConfigured()) {
    res.json({
      configured: false,
      message:
        'Razorpay API keys are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend .env to enable live payments.',
      planId,
      billingCycle,
      amountPaise: getPlanAmountPaise(planId, billingCycle),
      currency: 'INR',
    });
    return;
  }

  const order = await createRazorpayOrder({
    planId,
    billingCycle,
    tenantId,
    receipt: `rnt_${tenantId.slice(0, 8)}_${Date.now()}`,
  });

  const supabase = getAdminClient();
  await supabase.from('subscriptions').upsert(
    {
      tenant_id: tenantId,
      razorpay_order_id: order.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'tenant_id' },
  );

  res.json({
    configured: true,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: order.keyId,
    planId,
    billingCycle,
    planName: PLAN_CATALOG[planId].name,
  });
});

export const verifyPayment = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const orderId = requireString(req.body?.razorpay_order_id, 'razorpay_order_id');
  const paymentId = requireString(req.body?.razorpay_payment_id, 'razorpay_payment_id');
  const signature = requireString(req.body?.razorpay_signature, 'razorpay_signature');
  const planId = validateEnum(req.body?.plan_id, PAID_PLANS, 'plan_id') as PaidPlanId;
  const billingCycle = validateEnum(
    req.body?.billing_cycle ?? 'monthly',
    BILLING_CYCLES,
    'billing_cycle',
  ) as BillingCycle;

  const isValid = verifyRazorpayPaymentSignature(orderId, paymentId, signature);
  if (!isValid) {
    throw new HttpError(400, 'Invalid Razorpay payment signature.');
  }

  const supabase = getAdminClient();
  const periodEnd = computePeriodEnd(billingCycle);

  const { data, error } = await supabase
    .from('subscriptions')
    .upsert(
      {
        tenant_id: tenantId,
        plan_id: planId,
        billing_cycle: billingCycle,
        status: 'active',
        current_period_end: periodEnd,
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'tenant_id' },
    )
    .select()
    .single();

  if (error) throw error;

  await supabase.from('notifications').insert({
    tenant_id: tenantId,
    title: `Upgraded to ${PLAN_CATALOG[planId].name} Plan`,
    message: `Your ${billingCycle} subscription is now active through ${formatDate(periodEnd)}.`,
    type: 'success',
    link: '/profile',
    is_read: false,
  });

  res.json({ subscription: data, message: 'Subscription activated successfully.' });
});

export const handleRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = (req as Request & { rawBody?: string }).rawBody || JSON.stringify(req.body || {});

  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    res.status(202).json({ received: true, verified: false, reason: 'Webhook secret not configured' });
    return;
  }

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    throw new HttpError(401, 'Invalid webhook signature.');
  }

  const event = req.body?.event as string | undefined;
  const payment = req.body?.payload?.payment?.entity as
    | {
        id?: string;
        order_id?: string;
        notes?: { tenant_id?: string; plan_id?: string; billing_cycle?: string };
      }
    | undefined;

  if (event === 'payment.captured' && payment?.notes?.tenant_id && payment.notes.plan_id) {
    const planId = payment.notes.plan_id;
    const billingCycle = (payment.notes.billing_cycle === 'annual' ? 'annual' : 'monthly') as BillingCycle;
    if ((PAID_PLANS as readonly string[]).includes(planId)) {
      const supabase = getAdminClient();
      await supabase.from('subscriptions').upsert(
        {
          tenant_id: payment.notes.tenant_id,
          plan_id: planId,
          billing_cycle: billingCycle,
          status: 'active',
          current_period_end: computePeriodEnd(billingCycle),
          razorpay_order_id: payment.order_id ?? null,
          razorpay_payment_id: payment.id ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'tenant_id' },
      );
    }
  }

  res.json({ received: true, verified: true });
});
