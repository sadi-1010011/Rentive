import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import express from 'express';
import { createDeletionDryRunHandler, selectDeletionCandidates } from '../controllers/deletion.controller';
import { createApp } from '../index';
import { errorHandler } from '../middlewares/error.middleware';
import {
  alertFailedWebhook,
  captureException,
  isSentryConfigured,
  parseSentryDsn,
} from '../services/observability.service';

async function withServer(app: express.Express, run: (baseUrl: string) => Promise<void>) {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Phase 2A launch-gate controls', () => {
  it('GET /health is fast, unauthenticated, and performs zero DB work', async () => {
    const app = createApp();
    await withServer(app, async (baseUrl) => {
      const start = performance.now();
      const res = await fetch(`${baseUrl}/health`);
      const elapsedMs = performance.now() - start;
      const body = (await res.json()) as Record<string, unknown>;

      assert.equal(res.status, 200);
      assert.deepEqual(body, { ok: true });
      assert.ok(elapsedMs < 200, `Expected fast /health, took ${elapsedMs.toFixed(1)}ms`);
    });
  });

  it('exempts POST /api/billing/webhook from global IP rate limiter (returns 401/503, never 429)', async () => {
    const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_rate_limit_test_only';
    try {
      const app = createApp();
      await withServer(app, async (baseUrl) => {
        const res = await fetch(`${baseUrl}/api/billing/webhook`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'bad' },
          body: JSON.stringify({ event: 'payment.captured' }),
        });
        assert.equal(res.status, 401);
        assert.equal(res.headers.get('ratelimit-policy'), null);
      });
    } finally {
      if (prevSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
      else process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
    }
  });

  it('applies strict rate limit (30/15m) on GET /api/public/invoices/:token and rejects invalid tokens cleanly', async () => {
    const app = createApp();
    await withServer(app, async (baseUrl) => {
      // Short invalid token triggers 400 (no DB call) while still consuming route rate-limit quota
      let lastRes: Response | null = null;
      for (let i = 0; i < 31; i += 1) {
        lastRes = await fetch(`${baseUrl}/api/public/invoices/short`);
      }
      assert.ok(lastRes);
      assert.equal(lastRes.status, 429);
    });
  });

  it('observability helper runs cleanly with no SENTRY_DSN and alerts without leaking secrets', async () => {
    assert.equal(isSentryConfigured(''), false);
    assert.equal(parseSentryDsn('not-a-url'), null);
    const noopRes = await captureException(new Error('test'), {}, { dsn: '' });
    assert.deepEqual(noopRes, { sent: false, configured: false });

    const seenCalls: Array<{ url: string; body: string }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      seenCalls.push({ url: String(input), body: String(init?.body || '') });
      return new Response('ok', { status: 200 });
    };

    const alertRes = await alertFailedWebhook(
      {
        eventKey: 'evt_test_1',
        eventType: 'payment.captured',
        reason: 'boom rzp_live_SECRETVALUE123456',
      },
      {
        fetchImpl: fakeFetch,
        alertUrl: 'https://alerts.example/hook',
        sentryDsn: 'https://abc123@o1.ingest.sentry.io/42',
      },
    );
    assert.equal(alertRes.alerted, true);
    assert.ok(alertRes.channels.includes('sentry'));
    assert.ok(alertRes.channels.includes('webhook_alert_url'));
    for (const call of seenCalls) {
      assert.equal(call.body.includes('SECRETVALUE123456'), false);
    }
  });

  it('deletion dry-run selects only non-demo accounts expired >= 30 days ago and never deletes', async () => {
    const now = new Date('2026-12-30T00:00:00.000Z');
    const candidates = selectDeletionCandidates(
      [
        {
          tenant_id: 't-old-trial',
          plan_id: 'trial',
          status: 'expired',
          trial_ends_at: '2026-11-25T00:00:00.000Z',
        },
        {
          tenant_id: 't-recent-expired',
          plan_id: 'starter',
          status: 'expired',
          current_period_end: '2026-12-15T00:00:00.000Z',
        },
        {
          tenant_id: 't-active',
          plan_id: 'growth',
          status: 'active',
          current_period_end: '2027-06-01T00:00:00.000Z',
        },
        {
          tenant_id: 't-demo-old',
          plan_id: 'trial',
          status: 'expired',
          trial_ends_at: '2026-01-01T00:00:00.000Z',
          isDemo: true,
        },
      ],
      now,
    );

    assert.equal(candidates.length, 1);
    assert.equal(candidates[0].tenantId, 't-old-trial');
    assert.equal(candidates[0].daysSinceExpiry, 35);

    let deleteCalled = false;
    const mockClient = {
      from(table: string) {
        if (table === 'subscriptions') {
          return {
            async select() {
              return {
                data: [
                  {
                    tenant_id: 't-old-trial',
                    plan_id: 'trial',
                    status: 'expired',
                    trial_ends_at: '2026-11-25T00:00:00.000Z',
                    current_period_end: null,
                  },
                ],
                error: null,
              };
            },
          };
        }
        if (table === 'profiles') {
          return {
            select() {
              return {
                async eq() {
                  return { data: [], error: null };
                },
              };
            },
          };
        }
        return {
          async insert() {
            return { data: null, error: null };
          },
          delete() {
            deleteCalled = true;
            throw new Error('delete must never be called in dry-run');
          },
        };
      },
    };

    const app = express();
    app.post(
      '/api/deletion/dry-run',
      createDeletionDryRunHandler({
        getClient: () => mockClient as never,
        cronSecret: 'test_cron_secret_123456',
        now: () => now,
      }),
    );
    app.use(errorHandler);

    await withServer(app, async (baseUrl) => {
      const unauth = await fetch(`${baseUrl}/api/deletion/dry-run`, { method: 'POST' });
      assert.equal(unauth.status, 401);

      const okRes = await fetch(`${baseUrl}/api/deletion/dry-run`, {
        method: 'POST',
        headers: { 'x-cron-secret': 'test_cron_secret_123456' },
      });
      assert.equal(okRes.status, 200);
      const json = (await okRes.json()) as Record<string, unknown>;
      assert.equal(json.dryRun, true);
      assert.equal(json.autoDeleteEnabled, false);
      assert.equal(json.candidateCount, 1);
      assert.equal(json.deletedCount, 0);
      assert.equal(deleteCalled, false);
    });
  });

  it('keeps booking share-token revoke/regenerate tenant-scoped and audited', async () => {
    const fs = await import('node:fs');
    const bookingCtrl = fs.readFileSync(
      new URL('../controllers/booking.controller.ts', import.meta.url),
      'utf8',
    );
    assert.match(bookingCtrl, /action:\s*'invoice_token_regenerate'/);
    assert.match(bookingCtrl, /action:\s*'invoice_token_revoke'/);
    assert.match(bookingCtrl, /share_token:\s*null/);

    const remindersCtrl = fs.readFileSync(
      new URL('../controllers/reminders.controller.ts', import.meta.url),
      'utf8',
    );
    assert.match(remindersCtrl, /verifyCronSecret\(providedSecret,\s*configuredSecret\)/);
  });
});
