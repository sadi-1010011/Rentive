import type { Request, Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { formatDate } from '../utils/format';
import {
  BILLING_CYCLES,
  PAID_PLANS,
  PAYMENTS_UNAVAILABLE_MESSAGE,
  PLAN_CATALOG,
  buildWebhookEventKey,
  computeNextPeriodEnd,
  createRazorpayOrder,
  getPlanAmountPaise,
  isRazorpayConfigured,
  isRazorpayWebhookConfigured,
  resolveEffectiveSubscriptionStatus,
  sanitizePaymentFailureReason,
  validateCapturedPayment,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
  type BillingCycle,
  type CapturedPaymentEntity,
  type PaidPlanId,
} from '../services/razorpay.service';
import { asyncHandler, HttpError } from '../utils/httpError';
import { requireString, validateEnum } from '../utils/validation';

interface RefundEntity {
  id?: string;
  payment_id?: string;
  notes?: { tenant_id?: string };
}

function getAssetLimitForPlan(planId: string): number | null {
  if (planId === 'starter') return PLAN_CATALOG.starter.assetLimit;
  if (planId === 'growth') return PLAN_CATALOG.growth.assetLimit;
  return null;
}

async function ensureSubscriptionRow(tenantId: string) {
  const supabase = getAdminClient();
  const { data: existingSub, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (existingSub) return existingSub;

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
  return created;
}

async function updateWebhookEvent(
  eventKey: string,
  patch: {
    status: 'processing' | 'processed' | 'ignored' | 'failed';
    error_message?: string | null;
    tenant_id?: string | null;
    razorpay_payment_id?: string | null;
    razorpay_order_id?: string | null;
    processed_at?: string | null;
  },
) {
  const supabase = getAdminClient();
  const { error } = await supabase
    .from('billing_webhook_events')
    .update(patch)
    .eq('event_key', eventKey);

  if (error) {
    process.stderr.write(
      `[Billing Webhook] Failed to update event ${eventKey} status=${patch.status}: ${error.message}\n`,
    );
  }
}

export const getSubscription = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();

  let sub = await ensureSubscriptionRow(tenantId);

  const effectiveStatus = resolveEffectiveSubscriptionStatus(sub);
  if (effectiveStatus !== sub.status) {
    const { data: updated, error: updateErr } = await supabase
      .from('subscriptions')
      .update({
        status: effectiveStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('tenant_id', tenantId)
      .select()
      .single();

    if (updateErr) throw updateErr;
    sub = updated;
  }

  const { count: assetCount, error: countErr } = await supabase
    .from('assets')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId);

  if (countErr) throw countErr;

  res.json({
    subscription: sub,
    usage: {
      assets: assetCount ?? 0,
      assetLimit: getAssetLimitForPlan(sub.plan_id),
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
    process.stderr.write(
      `[Billing] Checkout requested for tenant=${tenantId}, but payment gateway keys are not configured.\n`,
    );
    res.json({
      configured: false,
      message: PAYMENTS_UNAVAILABLE_MESSAGE,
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
  await ensureSubscriptionRow(tenantId);

  const { error: updateErr } = await supabase
    .from('subscriptions')
    .update({
      pending_order_id: order.id,
      pending_plan_id: planId,
      pending_billing_cycle: billingCycle,
      pending_amount_paise: order.amount,
      last_payment_status: 'pending',
      last_payment_error: null,
      last_payment_failed_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('tenant_id', tenantId);

  if (updateErr) throw updateErr;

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

  if (!isRazorpayConfigured()) {
    process.stderr.write(
      `[Billing] Payment verification requested for tenant=${tenantId}, but payment gateway keys are not configured.\n`,
    );
    throw new HttpError(503, PAYMENTS_UNAVAILABLE_MESSAGE);
  }

  const isValid = verifyRazorpayPaymentSignature(orderId, paymentId, signature);
  if (!isValid) {
    throw new HttpError(400, 'Invalid payment signature.');
  }

  const supabase = getAdminClient();
  const { data: sub, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  if (!sub || (sub.pending_order_id !== orderId && sub.razorpay_order_id !== orderId)) {
    throw new HttpError(400, 'Payment order does not match this account.');
  }

  // Webhook is the sole source of truth for activation — never activate from the browser callback alone.
  const activated =
    sub.status === 'active' &&
    (sub.razorpay_payment_id === paymentId || sub.razorpay_order_id === orderId);

  res.json({
    verified: true,
    activated,
    status: activated ? 'active' : 'confirming',
    subscription: sub,
    message: activated
      ? 'Subscription activated successfully.'
      : 'Payment received. Confirming your subscription...',
  });
});

export const handleRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
  if (!isRazorpayWebhookConfigured()) {
    process.stderr.write(
      '[Billing Webhook] Webhook received, but webhook signing secret is not configured. Returning 503 for retry.\n',
    );
    res.status(503).json({ error: PAYMENTS_UNAVAILABLE_MESSAGE });
    return;
  }

  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = (req as Request & { rawBody?: string }).rawBody || '';

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    throw new HttpError(401, 'Invalid webhook signature.');
  }

  const eventType = String(req.body?.event || '');
  const payment = req.body?.payload?.payment?.entity as CapturedPaymentEntity | undefined;
  const order = req.body?.payload?.order?.entity as { id?: string } | undefined;
  const refund = req.body?.payload?.refund?.entity as RefundEntity | undefined;
  const eventIdHeader = req.headers['x-razorpay-event-id'];
  const entityId = payment?.id || refund?.id || order?.id || null;
  const eventKey = buildWebhookEventKey(
    typeof eventIdHeader === 'string' ? eventIdHeader : undefined,
    eventType,
    entityId,
  );

  const supabase = getAdminClient();

  // Atomically claim event key for idempotency
  const { error: claimErr } = await supabase.from('billing_webhook_events').insert({
    event_key: eventKey,
    event_type: eventType,
    razorpay_payment_id: payment?.id ?? refund?.payment_id ?? null,
    razorpay_order_id: payment?.order_id ?? order?.id ?? null,
    tenant_id: payment?.notes?.tenant_id ?? refund?.notes?.tenant_id ?? null,
    status: 'processing',
  });

  if (claimErr) {
    if (claimErr.code === '23505') {
      const { data: existingEvent, error: lookupErr } = await supabase
        .from('billing_webhook_events')
        .select('status')
        .eq('event_key', eventKey)
        .maybeSingle();

      if (lookupErr) throw lookupErr;

      if (existingEvent && existingEvent.status === 'failed') {
        const { error: retryErr } = await supabase
          .from('billing_webhook_events')
          .update({
            status: 'processing',
            error_message: null,
          })
          .eq('event_key', eventKey);
        if (retryErr) throw retryErr;
      } else {
        res.json({ received: true, verified: true, duplicate: true });
        return;
      }
    } else {
      throw claimErr;
    }
  }

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const noteTenantId = payment?.notes?.tenant_id?.trim() || null;
      let existingSub = null;

      if (noteTenantId) {
        const { data, error } = await supabase
          .from('subscriptions')
          .select('*')
          .eq('tenant_id', noteTenantId)
          .maybeSingle();
        if (error) throw error;
        existingSub = data;
      }

      const validation = validateCapturedPayment(payment, existingSub);
      if (!validation.valid) {
        process.stderr.write(
          `[Billing Webhook] Ignoring ${eventType} (${eventKey}): ${validation.reason}\n`,
        );
        await updateWebhookEvent(eventKey, {
          status: 'ignored',
          error_message: validation.reason.slice(0, 240),
          tenant_id: noteTenantId,
          processed_at: new Date().toISOString(),
        });
        res.json({ received: true, verified: true, ignored: true });
        return;
      }

      // Payment-level idempotency (protects against order.paid + payment.captured both arriving)
      if (
        existingSub &&
        existingSub.status === 'active' &&
        payment?.id &&
        existingSub.razorpay_payment_id === payment.id
      ) {
        await updateWebhookEvent(eventKey, {
          status: 'processed',
          tenant_id: validation.tenantId,
          razorpay_payment_id: payment.id,
          razorpay_order_id: payment.order_id ?? null,
          processed_at: new Date().toISOString(),
        });
        res.json({ received: true, verified: true, duplicate: true });
        return;
      }

      const periodEnd = computeNextPeriodEnd(
        validation.billingCycle,
        existingSub?.status === 'active' ? existingSub.current_period_end : null,
      );
      const nowIso = new Date().toISOString();

      const { error: upsertErr } = await supabase.from('subscriptions').upsert(
        {
          tenant_id: validation.tenantId,
          plan_id: validation.planId,
          billing_cycle: validation.billingCycle,
          status: 'active',
          current_period_end: periodEnd,
          razorpay_order_id: payment?.order_id ?? order?.id ?? null,
          razorpay_payment_id: payment?.id ?? null,
          pending_order_id: null,
          pending_plan_id: null,
          pending_billing_cycle: null,
          pending_amount_paise: null,
          last_payment_status: 'captured',
          last_payment_error: null,
          last_payment_failed_at: null,
          updated_at: nowIso,
        },
        { onConflict: 'tenant_id' },
      );

      if (upsertErr) throw upsertErr;

      const { error: notifErr } = await supabase.from('notifications').insert({
        tenant_id: validation.tenantId,
        title: `Upgraded to ${PLAN_CATALOG[validation.planId].name} Plan`,
        message: `Your ${validation.billingCycle} subscription is now active through ${formatDate(periodEnd)}.`,
        type: 'success',
        link: '/profile',
        is_read: false,
      });

      if (notifErr) {
        process.stderr.write(
          `[Billing Webhook] Notification insert failed for tenant=${validation.tenantId}: ${notifErr.message}\n`,
        );
      }

      await updateWebhookEvent(eventKey, {
        status: 'processed',
        tenant_id: validation.tenantId,
        razorpay_payment_id: payment?.id ?? null,
        razorpay_order_id: payment?.order_id ?? order?.id ?? null,
        processed_at: nowIso,
      });

      res.json({ received: true, verified: true });
      return;
    }

    if (eventType === 'payment.failed') {
      let tenantId = payment?.notes?.tenant_id?.trim() || null;

      if (!tenantId && payment?.order_id) {
        const { data: matchedSub, error: lookupErr } = await supabase
          .from('subscriptions')
          .select('tenant_id')
          .eq('pending_order_id', payment.order_id)
          .maybeSingle();
        if (lookupErr) throw lookupErr;
        tenantId = matchedSub?.tenant_id ?? null;
      }

      if (!tenantId) {
        await updateWebhookEvent(eventKey, {
          status: 'ignored',
          error_message: 'Unable to match failed payment to tenant',
          processed_at: new Date().toISOString(),
        });
        res.json({ received: true, verified: true, ignored: true });
        return;
      }

      const safeReason = sanitizePaymentFailureReason(payment?.error_description);
      const nowIso = new Date().toISOString();

      // Never activate or wipe out an existing plan/trial on a failed payment.
      const { error: updateErr } = await supabase
        .from('subscriptions')
        .update({
          last_payment_status: 'failed',
          last_payment_error: safeReason,
          last_payment_failed_at: nowIso,
          updated_at: nowIso,
        })
        .eq('tenant_id', tenantId);

      if (updateErr) throw updateErr;

      const { error: notifErr } = await supabase.from('notifications').insert({
        tenant_id: tenantId,
        title: 'Subscription payment failed',
        message: safeReason,
        type: 'warning',
        link: '/profile',
        is_read: false,
      });

      if (notifErr) {
        process.stderr.write(
          `[Billing Webhook] Failure notification insert failed for tenant=${tenantId}: ${notifErr.message}\n`,
        );
      }

      await updateWebhookEvent(eventKey, {
        status: 'processed',
        tenant_id: tenantId,
        razorpay_payment_id: payment?.id ?? null,
        razorpay_order_id: payment?.order_id ?? null,
        processed_at: nowIso,
      });

      res.json({ received: true, verified: true });
      return;
    }

    if (eventType === 'refund.processed') {
      const refundedPaymentId = refund?.payment_id || payment?.id || null;
      let tenantId =
        refund?.notes?.tenant_id?.trim() || payment?.notes?.tenant_id?.trim() || null;

      if (!tenantId && refundedPaymentId) {
        const { data: matchedSub, error: lookupErr } = await supabase
          .from('subscriptions')
          .select('tenant_id')
          .eq('razorpay_payment_id', refundedPaymentId)
          .maybeSingle();
        if (lookupErr) throw lookupErr;
        tenantId = matchedSub?.tenant_id ?? null;
      }

      if (!tenantId) {
        await updateWebhookEvent(eventKey, {
          status: 'ignored',
          error_message: 'Unable to match refund to tenant',
          processed_at: new Date().toISOString(),
        });
        res.json({ received: true, verified: true, ignored: true });
        return;
      }

      const nowIso = new Date().toISOString();

      // Record refund status without altering subscription status (per approved plan).
      const { error: updateErr } = await supabase
        .from('subscriptions')
        .update({
          last_payment_status: 'refunded',
          updated_at: nowIso,
        })
        .eq('tenant_id', tenantId);

      if (updateErr) throw updateErr;

      const { error: notifErr } = await supabase.from('notifications').insert({
        tenant_id: tenantId,
        title: 'Payment refunded',
        message: 'A recent subscription payment refund has been processed.',
        type: 'info',
        link: '/profile',
        is_read: false,
      });

      if (notifErr) {
        process.stderr.write(
          `[Billing Webhook] Refund notification insert failed for tenant=${tenantId}: ${notifErr.message}\n`,
        );
      }

      await updateWebhookEvent(eventKey, {
        status: 'processed',
        tenant_id: tenantId,
        razorpay_payment_id: refundedPaymentId,
        processed_at: nowIso,
      });

      res.json({ received: true, verified: true });
      return;
    }

    await updateWebhookEvent(eventKey, {
      status: 'ignored',
      processed_at: new Date().toISOString(),
    });
    res.json({ received: true, verified: true, ignored: true });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    await updateWebhookEvent(eventKey, {
      status: 'failed',
      error_message: errMsg.slice(0, 240),
    });
    throw err;
  }
});
