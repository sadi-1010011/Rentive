import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { createRazorpayWebhookHandler } from '../controllers/billing.controller';
import { errorHandler } from '../middlewares/error.middleware';
import {
  computePeriodStart,
  resolveReceiptReference,
  validateCapturedPayment,
} from '../services/razorpay.service';

const WEBHOOK_SECRET = 'test_webhook_secret_only_for_unit_tests';
const TENANT_A = 'aafc04c7-ac16-4679-a1e9-4acb168c8163';
const TENANT_B = '125bb8ee-1b2d-4474-a9f4-e46c1ffe5a6c';
const FIXED_NOW = new Date('2026-12-25T02:00:00.000Z');

interface Row {
  [key: string]: unknown;
}

function createMockSupabase(initialSubs: Row[] = []) {
  const tables: Record<string, Row[]> = {
    subscriptions: initialSubs.map((r) => ({ ...r })),
    subscription_payments: [],
    billing_webhook_events: [],
    notifications: [],
  };

  function matches(row: Row, filters: Array<[string, unknown]>) {
    return filters.every(([k, v]) => row[k] === v);
  }

  // Simulates Postgres row-level FOR UPDATE lock + unique razorpay_payment_id guard
  async function rpc(name: string, args: Row) {
    if (name !== 'activate_subscription_atomic') {
      return { data: null, error: { code: 'PGRST202', message: `Unknown RPC ${name}` } };
    }
    const tenantId = String(args.p_tenant_id);
    const paymentId = (args.p_razorpay_payment_id as string | null) ?? null;

    let sub = tables.subscriptions.find((r) => r.tenant_id === tenantId);
    if (!sub) {
      sub = {
        id: `sub_${tables.subscriptions.length + 1}`,
        tenant_id: tenantId,
        plan_id: 'trial',
        billing_cycle: 'monthly',
        status: 'trialing',
      };
      tables.subscriptions.push(sub);
    }

    if (sub.status === 'active' && paymentId && sub.razorpay_payment_id === paymentId) {
      return { data: { activated: false, duplicate: true }, error: null };
    }
    if (paymentId && tables.subscription_payments.some((p) => p.razorpay_payment_id === paymentId)) {
      return { data: { activated: false, duplicate: true }, error: null };
    }

    const paymentRowId = `sp_${tables.subscription_payments.length + 1}`;
    tables.subscription_payments.push({
      id: paymentRowId,
      tenant_id: tenantId,
      plan_id: args.p_plan_id,
      billing_cycle: args.p_billing_cycle,
      amount_paise: args.p_amount_paise,
      currency: args.p_currency || 'INR',
      status: 'captured',
      razorpay_order_id: args.p_razorpay_order_id ?? null,
      razorpay_payment_id: paymentId,
      receipt_reference: args.p_receipt_reference ?? null,
      period_start: args.p_period_start,
      period_end: args.p_period_end,
      paid_at: args.p_now ?? FIXED_NOW.toISOString(),
      refunded_at: null,
    });

    Object.assign(sub, {
      plan_id: args.p_plan_id,
      billing_cycle: args.p_billing_cycle,
      status: 'active',
      current_period_start: args.p_period_start,
      current_period_end: args.p_period_end,
      razorpay_order_id: args.p_razorpay_order_id ?? null,
      razorpay_payment_id: paymentId,
      last_payment_amount_paise: args.p_amount_paise,
      last_payment_currency: args.p_currency || 'INR',
      last_receipt_reference: args.p_receipt_reference ?? null,
      pending_order_id: null,
      pending_plan_id: null,
      pending_billing_cycle: null,
      pending_amount_paise: null,
      pending_receipt_reference: null,
      last_payment_status: 'captured',
      last_payment_error: null,
      last_payment_failed_at: null,
      updated_at: args.p_now ?? FIXED_NOW.toISOString(),
    });

    tables.notifications.push({
      id: `notif_${tables.notifications.length + 1}`,
      tenant_id: tenantId,
      title: args.p_notification_title,
      message: args.p_notification_message,
      type: 'success',
      link: '/profile',
      is_read: false,
    });

    return { data: { activated: true, duplicate: false, payment_record_id: paymentRowId }, error: null };
  }

  function from(table: string) {
    const rows = tables[table] ?? [];

    return {
      select() {
        const filters: Array<[string, unknown]> = [];
        const builder = {
          eq(col: string, val: unknown) {
            filters.push([col, val]);
            return builder;
          },
          async maybeSingle() {
            const found = rows.find((r) => matches(r, filters)) ?? null;
            return { data: found ? { ...found } : null, error: null };
          },
          async single() {
            const found = rows.find((r) => matches(r, filters)) ?? null;
            return found
              ? { data: { ...found }, error: null }
              : { data: null, error: { code: 'PGRST116', message: 'Not found' } };
          },
        };
        return builder;
      },
      async insert(payload: Row) {
        if (table === 'billing_webhook_events') {
          if (rows.some((r) => r.event_key === payload.event_key)) {
            return { data: null, error: { code: '23505', message: 'duplicate key' } };
          }
          rows.push({ ...payload, received_at: FIXED_NOW.toISOString() });
          return { data: { ...payload }, error: null };
        }
        rows.push({ ...payload, id: `notif_${rows.length + 1}` });
        return { data: { ...payload }, error: null };
      },
      async upsert(payload: Row, opts?: { onConflict?: string }) {
        const conflictKey = opts?.onConflict || 'tenant_id';
        const idx = rows.findIndex((r) => r[conflictKey] === payload[conflictKey]);
        if (idx >= 0) {
          rows[idx] = { ...rows[idx], ...payload };
        } else {
          rows.push({ ...payload });
        }
        return { data: { ...payload }, error: null };
      },
      update(patch: Row) {
        const filters: Array<[string, unknown]> = [];
        const builder = {
          eq(col: string, val: unknown) {
            filters.push([col, val]);
            return builder;
          },
          then(
            onFulfilled: (value: { data: null; error: null }) => unknown,
            onRejected?: (reason: unknown) => unknown,
          ) {
            for (let i = 0; i < rows.length; i += 1) {
              if (matches(rows[i], filters)) {
                rows[i] = { ...rows[i], ...patch };
              }
            }
            return Promise.resolve({ data: null, error: null }).then(onFulfilled, onRejected);
          },
        };
        return builder;
      },
    };
  }

  return {
    client: { from, rpc } as unknown as Parameters<typeof createRazorpayWebhookHandler>[0] extends {
      getClient?: () => infer T;
    }
      ? T
      : never,
    tables,
  };
}

function sign(rawBody: string, secret = WEBHOOK_SECRET): string {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

async function withWebhookServer(
  handler: express.RequestHandler,
  run: (baseUrl: string) => Promise<void>,
) {
  const app = express();
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if (buf && buf.length > 0) {
          (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
        }
      },
    }),
  );
  app.post('/api/billing/webhook', handler);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;

  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

async function postWebhook(
  baseUrl: string,
  payload: unknown,
  opts: { signature?: string; eventId?: string } = {},
) {
  const rawBody = JSON.stringify(payload);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-razorpay-signature': opts.signature ?? sign(rawBody),
  };
  if (opts.eventId) {
    headers['x-razorpay-event-id'] = opts.eventId;
  }

  const res = await fetch(`${baseUrl}/api/billing/webhook`, {
    method: 'POST',
    headers,
    body: rawBody,
  });
  const json = (await res.json()) as Record<string, unknown>;
  return { status: res.status, json };
}

function trialSubscriptionRow(overrides: Row = {}): Row {
  return {
    id: 'sub_1',
    tenant_id: TENANT_A,
    plan_id: 'trial',
    billing_cycle: 'monthly',
    status: 'trialing',
    trial_ends_at: '2027-01-04T19:42:24.372Z',
    current_period_start: null,
    current_period_end: null,
    razorpay_order_id: null,
    razorpay_payment_id: null,
    pending_order_id: 'order_UFd3Pn4U5QvyHt',
    pending_plan_id: 'starter',
    pending_billing_cycle: 'monthly',
    pending_amount_paise: 99900,
    pending_receipt_reference: 'rnt_aafc04c7_1766523635000',
    last_payment_status: 'pending',
    last_payment_error: null,
    last_payment_failed_at: null,
    last_payment_amount_paise: null,
    last_payment_currency: null,
    last_receipt_reference: null,
    updated_at: '2026-12-23T21:00:35.233Z',
    ...overrides,
  };
}

describe('razorpay billing helpers', () => {
  it('resolves receipt reference from order receipt or matching pending order receipt', () => {
    assert.equal(
      resolveReceiptReference({
        orderReceipt: 'rnt_from_order',
        pendingReceipt: 'rnt_from_pending',
        orderId: 'order_1',
        pendingOrderId: 'order_1',
      }),
      'rnt_from_order',
    );
    assert.equal(
      resolveReceiptReference({
        orderReceipt: null,
        pendingReceipt: 'rnt_from_pending',
        orderId: 'order_1',
        pendingOrderId: 'order_1',
      }),
      'rnt_from_pending',
    );
    assert.equal(
      resolveReceiptReference({
        orderReceipt: null,
        pendingReceipt: 'rnt_from_pending',
        orderId: 'order_other',
        pendingOrderId: 'order_1',
      }),
      null,
    );
  });

  it('preserves period start on active renewal and resets on trial upgrade or expired renewal', () => {
    assert.equal(
      computePeriodStart({ status: 'trialing', current_period_start: null }, FIXED_NOW),
      FIXED_NOW.toISOString(),
    );
    assert.equal(
      computePeriodStart(
        {
          status: 'active',
          current_period_start: '2026-12-01T00:00:00.000Z',
          current_period_end: '2027-01-01T00:00:00.000Z',
        },
        FIXED_NOW,
      ),
      '2026-12-01T00:00:00.000Z',
    );
    assert.equal(
      computePeriodStart(
        {
          status: 'active',
          current_period_start: '2026-11-01T00:00:00.000Z',
          current_period_end: '2026-12-01T00:00:00.000Z',
        },
        FIXED_NOW,
      ),
      FIXED_NOW.toISOString(),
    );
  });

  it('rejects non-captured payment status and cross-tenant mismatch in validateCapturedPayment', () => {
    const failedStatus = validateCapturedPayment({
      id: 'pay_failed',
      order_id: 'order_1',
      status: 'failed',
      amount: 99900,
      currency: 'INR',
      notes: { tenant_id: TENANT_A, plan_id: 'starter', billing_cycle: 'monthly' },
    });
    assert.equal(failedStatus.valid, false);

    const tenantMismatch = validateCapturedPayment(
      {
        id: 'pay_x',
        order_id: 'order_1',
        status: 'captured',
        amount: 99900,
        currency: 'INR',
        notes: { tenant_id: TENANT_B, plan_id: 'starter', billing_cycle: 'monthly' },
      },
      { tenant_id: TENANT_A },
    );
    assert.equal(tenantMismatch.valid, false);
  });
});

describe('POST /api/billing/webhook (HTTP raw-body + idempotency)', () => {
  it('activates once on valid payment.captured, persists all fields, and ignores duplicate replay + order.paid', async () => {
    const mock = createMockSupabase([trialSubscriptionRow()]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => true,
      webhookSecret: WEBHOOK_SECRET,
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      const capturedPayload = {
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_UFd6SRaEEkQ7Tx',
              order_id: 'order_UFd3Pn4U5QvyHt',
              amount: 99900,
              currency: 'INR',
              status: 'captured',
              notes: {
                tenant_id: TENANT_A,
                plan_id: 'starter',
                billing_cycle: 'monthly',
              },
            },
          },
        },
      };

      const first = await postWebhook(baseUrl, capturedPayload, { eventId: 'evt_cap_1' });
      assert.equal(first.status, 200);
      assert.equal(first.json.received, true);
      assert.equal(first.json.verified, true);
      assert.equal(first.json.duplicate, undefined);

      const subAfterFirst = mock.tables.subscriptions[0];
      assert.equal(subAfterFirst.plan_id, 'starter');
      assert.equal(subAfterFirst.billing_cycle, 'monthly');
      assert.equal(subAfterFirst.status, 'active');
      assert.equal(subAfterFirst.current_period_start, '2026-12-25T02:00:00.000Z');
      assert.equal(subAfterFirst.current_period_end, '2027-01-25T02:00:00.000Z');
      assert.equal(subAfterFirst.razorpay_order_id, 'order_UFd3Pn4U5QvyHt');
      assert.equal(subAfterFirst.razorpay_payment_id, 'pay_UFd6SRaEEkQ7Tx');
      assert.equal(subAfterFirst.last_payment_amount_paise, 99900);
      assert.equal(subAfterFirst.last_payment_currency, 'INR');
      assert.equal(subAfterFirst.last_receipt_reference, 'rnt_aafc04c7_1766523635000');
      assert.equal(subAfterFirst.pending_order_id, null);
      assert.equal(subAfterFirst.pending_receipt_reference, null);
      assert.equal(subAfterFirst.last_payment_status, 'captured');
      assert.equal(mock.tables.notifications.length, 1);

      // Exact duplicate event replay changes nothing
      const replay = await postWebhook(baseUrl, capturedPayload, { eventId: 'evt_cap_1' });
      assert.equal(replay.status, 200);
      assert.equal(replay.json.duplicate, true);
      assert.equal(mock.tables.subscriptions[0].current_period_end, '2027-01-25T02:00:00.000Z');
      assert.equal(mock.tables.notifications.length, 1);

      // Secondary order.paid event for same payment ID changes nothing (no double extension)
      const orderPaid = await postWebhook(
        baseUrl,
        {
          event: 'order.paid',
          payload: {
            payment: capturedPayload.payload.payment,
            order: {
              entity: {
                id: 'order_UFd3Pn4U5QvyHt',
                receipt: 'rnt_aafc04c7_1766523635000',
              },
            },
          },
        },
        { eventId: 'evt_ord_1' },
      );
      assert.equal(orderPaid.status, 200);
      assert.equal(orderPaid.json.duplicate, true);
      assert.equal(mock.tables.subscriptions[0].current_period_end, '2027-01-25T02:00:00.000Z');
      assert.equal(mock.tables.notifications.length, 1);
    });
  });

  it('rejects bad signature with 401 and leaves database untouched', async () => {
    const mock = createMockSupabase([trialSubscriptionRow()]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => true,
      webhookSecret: WEBHOOK_SECRET,
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      const res = await postWebhook(
        baseUrl,
        { event: 'payment.captured' },
        { signature: 'deadbeef_bad_signature', eventId: 'evt_bad_sig' },
      );
      assert.equal(res.status, 401);
      assert.equal(mock.tables.billing_webhook_events.length, 0);
      assert.equal(mock.tables.subscriptions[0].status, 'trialing');
    });
  });

  it('returns 503 when webhook verification is unconfigured without leaking env names', async () => {
    const mock = createMockSupabase([trialSubscriptionRow()]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => false,
      webhookSecret: '',
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      const res = await postWebhook(baseUrl, { event: 'payment.captured' }, { eventId: 'evt_503' });
      assert.equal(res.status, 503);
      assert.doesNotMatch(String(res.json.error || ''), /RAZORPAY|WEBHOOK|SECRET|\.env/i);
    });
  });

  it('does not activate on payment.failed and keeps trial intact with sanitized error', async () => {
    const mock = createMockSupabase([trialSubscriptionRow()]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => true,
      webhookSecret: WEBHOOK_SECRET,
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      const res = await postWebhook(
        baseUrl,
        {
          event: 'payment.failed',
          payload: {
            payment: {
              entity: {
                id: 'pay_fail_1',
                order_id: 'order_UFd3Pn4U5QvyHt',
                error_description: 'Payment declined by issuing bank.',
                notes: { tenant_id: TENANT_A },
              },
            },
          },
        },
        { eventId: 'evt_fail_1' },
      );
      assert.equal(res.status, 200);
      assert.equal(mock.tables.subscriptions[0].plan_id, 'trial');
      assert.equal(mock.tables.subscriptions[0].status, 'trialing');
      assert.equal(mock.tables.subscriptions[0].last_payment_status, 'failed');
      assert.equal(
        mock.tables.subscriptions[0].last_payment_error,
        'Payment declined by issuing bank.',
      );
      assert.equal(mock.tables.subscriptions[0].razorpay_payment_id, null);
    });
  });

  it('ignores cross-tenant order replay, plan mismatch, wrong amount, and invalid UUID tenant', async () => {
    const mock = createMockSupabase([
      trialSubscriptionRow(),
      trialSubscriptionRow({
        id: 'sub_2',
        tenant_id: TENANT_B,
        pending_order_id: null,
        pending_plan_id: null,
        pending_billing_cycle: null,
        pending_amount_paise: null,
        pending_receipt_reference: null,
      }),
    ]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => true,
      webhookSecret: WEBHOOK_SECRET,
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      // Cross-tenant: order belongs to TENANT_A, notes claim TENANT_B
      const crossTenant = await postWebhook(
        baseUrl,
        {
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_cross',
                order_id: 'order_UFd3Pn4U5QvyHt',
                amount: 99900,
                currency: 'INR',
                status: 'captured',
                notes: { tenant_id: TENANT_B, plan_id: 'starter', billing_cycle: 'monthly' },
              },
            },
          },
        },
        { eventId: 'evt_cross' },
      );
      assert.equal(crossTenant.status, 200);
      assert.equal(crossTenant.json.ignored, true);

      // Plan mismatch against pending order
      const planMismatch = await postWebhook(
        baseUrl,
        {
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_plan_mismatch',
                order_id: 'order_UFd3Pn4U5QvyHt',
                amount: 249900,
                currency: 'INR',
                status: 'captured',
                notes: { tenant_id: TENANT_A, plan_id: 'growth', billing_cycle: 'monthly' },
              },
            },
          },
        },
        { eventId: 'evt_plan_mismatch' },
      );
      assert.equal(planMismatch.json.ignored, true);

      // Wrong amount
      const badAmount = await postWebhook(
        baseUrl,
        {
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_amt',
                order_id: 'order_UFd3Pn4U5QvyHt',
                amount: 100,
                currency: 'INR',
                status: 'captured',
                notes: { tenant_id: TENANT_A, plan_id: 'starter', billing_cycle: 'monthly' },
              },
            },
          },
        },
        { eventId: 'evt_bad_amt' },
      );
      assert.equal(badAmount.json.ignored, true);

      // Invalid non-UUID tenant_id does not crash event claim insert
      const badUuid = await postWebhook(
        baseUrl,
        {
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: 'pay_bad_uuid',
                order_id: 'order_unknown',
                amount: 99900,
                currency: 'INR',
                status: 'captured',
                notes: { tenant_id: 'not-a-uuid', plan_id: 'starter', billing_cycle: 'monthly' },
              },
            },
          },
        },
        { eventId: 'evt_bad_uuid' },
      );
      assert.equal(badUuid.status, 200);
      assert.equal(badUuid.json.ignored, true);

      assert.equal(mock.tables.subscriptions[0].status, 'trialing');
      assert.equal(mock.tables.subscriptions[1].status, 'trialing');
      assert.equal(mock.tables.notifications.length, 0);
    });
  });

  it('activates pre-migration pending order via order.paid using order.receipt and order.notes fallback', async () => {
    const mock = createMockSupabase([
      trialSubscriptionRow({ pending_receipt_reference: null }),
    ]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => true,
      webhookSecret: WEBHOOK_SECRET,
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      const res = await postWebhook(
        baseUrl,
        {
          event: 'order.paid',
          payload: {
            payment: {
              entity: {
                id: 'pay_UFd6SRaEEkQ7Tx',
                order_id: 'order_UFd3Pn4U5QvyHt',
                amount: 99900,
                currency: 'INR',
                status: 'captured',
              },
            },
            order: {
              entity: {
                id: 'order_UFd3Pn4U5QvyHt',
                receipt: 'rnt_aafc04c7_replay',
                notes: {
                  tenant_id: TENANT_A,
                  plan_id: 'starter',
                  billing_cycle: 'monthly',
                },
              },
            },
          },
        },
        { eventId: 'evt_replay_order_paid' },
      );

      assert.equal(res.status, 200);
      assert.equal(res.json.ignored, undefined);
      const sub = mock.tables.subscriptions[0];
      assert.equal(sub.plan_id, 'starter');
      assert.equal(sub.status, 'active');
      assert.equal(sub.last_receipt_reference, 'rnt_aafc04c7_replay');
      assert.equal(sub.last_payment_amount_paise, 99900);
      assert.equal(sub.last_payment_currency, 'INR');
    });
  });

  it('concurrent payment.captured + order.paid activates once, writes 1 payment row, and inserts 1 notification', async () => {
    const mock = createMockSupabase([trialSubscriptionRow()]);
    const handler = createRazorpayWebhookHandler({
      getClient: () => mock.client,
      isWebhookConfigured: () => true,
      webhookSecret: WEBHOOK_SECRET,
      now: () => FIXED_NOW,
    });

    await withWebhookServer(handler, async (baseUrl) => {
      const paymentEntity = {
        id: 'pay_concurrent_1',
        order_id: 'order_UFd3Pn4U5QvyHt',
        amount: 99900,
        currency: 'INR',
        status: 'captured',
        notes: { tenant_id: TENANT_A, plan_id: 'starter', billing_cycle: 'monthly' },
      };

      const [r1, r2] = await Promise.all([
        postWebhook(
          baseUrl,
          { event: 'payment.captured', payload: { payment: { entity: paymentEntity } } },
          { eventId: 'evt_conc_cap' },
        ),
        postWebhook(
          baseUrl,
          {
            event: 'order.paid',
            payload: {
              payment: { entity: paymentEntity },
              order: { entity: { id: 'order_UFd3Pn4U5QvyHt', receipt: 'rnt_conc_1' } },
            },
          },
          { eventId: 'evt_conc_ord' },
        ),
      ]);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      const duplicateCount = [r1, r2].filter((r) => r.json.duplicate === true).length;
      assert.equal(duplicateCount, 1);
      assert.equal(mock.tables.subscription_payments.length, 1);
      assert.equal(mock.tables.notifications.length, 1);
      assert.equal(mock.tables.subscriptions[0].current_period_end, '2027-01-25T02:00:00.000Z');

      // Refund updates both subscription and payment history accurately
      const refundRes = await postWebhook(
        baseUrl,
        {
          event: 'refund.processed',
          payload: {
            refund: {
              entity: {
                id: 'rfnd_1',
                payment_id: 'pay_concurrent_1',
                notes: { tenant_id: TENANT_A },
              },
            },
          },
        },
        { eventId: 'evt_refund_1' },
      );
      assert.equal(refundRes.status, 200);
      assert.equal(refundRes.json.ignored, undefined, `Unexpected ignored: ${JSON.stringify(refundRes.json)}`);
      assert.equal(mock.tables.subscriptions[0].last_payment_status, 'refunded');
      assert.equal(mock.tables.subscription_payments[0].status, 'refunded');
      assert.ok(mock.tables.subscription_payments[0].refunded_at);
    });
  });
});
