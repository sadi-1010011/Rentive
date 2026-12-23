import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { describe, it } from 'node:test';
import type { NextFunction, Response } from 'express';
import type { AuthRequest } from '../middlewares/auth.middleware';
import {
  DEMO_READ_ONLY_MESSAGE,
  blockDemoWrites,
} from '../middlewares/demoReadOnly.middleware';
import { requireAuth } from '../middlewares/auth.middleware';
import { summarizePayments } from '../services/booking.service';
import {
  DEMO_BUSINESS_NAME,
  DEMO_BUSINESS_STATE,
  DEMO_RESET_INTERVAL_MS,
  DEMO_SAMPLE_GSTIN,
  DEMO_TOKEN_PREFIX,
  DEMO_TOKEN_SCOPE,
  DEMO_TOKEN_TTL_SECONDS,
  DEMO_UNAVAILABLE_MESSAGE,
  buildDemoSeedPlan,
  getDemoTokenSecret,
  isDemoResetStale,
  isDemoTokenString,
  mintDemoSession,
  sanitizeDemoProfileResponse,
  signDemoToken,
  verifyCronSecret,
  verifyDemoToken,
} from '../services/demo.service';

const TEST_SECRET = crypto.randomBytes(32).toString('hex');
const OTHER_SECRET = crypto.randomBytes(32).toString('hex');
const DEMO_TENANT_ID = '11111111-2222-4333-8444-555555555555';

function makeMockRes() {
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;
  return {
    res,
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

describe('demo token signing & verification', () => {
  it('mints a 1-hour HMAC-SHA256 token with ONLY sub, iat, exp, and scope', () => {
    const nowSec = 1_700_000_000;
    const { token, payload } = signDemoToken(DEMO_TENANT_ID, TEST_SECRET, nowSec);

    assert.equal(isDemoTokenString(token), true);
    assert.equal(token.startsWith(DEMO_TOKEN_PREFIX), true);
    assert.deepEqual(Object.keys(payload).sort(), ['exp', 'iat', 'scope', 'sub']);
    assert.equal(payload.sub, DEMO_TENANT_ID);
    assert.equal(payload.iat, nowSec);
    assert.equal(payload.exp, nowSec + DEMO_TOKEN_TTL_SECONDS);
    assert.equal(payload.scope, DEMO_TOKEN_SCOPE);

    const verified = verifyDemoToken(token, TEST_SECRET, nowSec + 10);
    assert.equal(verified.valid, true);
    if (verified.valid) {
      assert.deepEqual(verified.payload, payload);
    }
  });

  it('rejects tampered payload, tampered signature, wrong secret, and expired tokens', () => {
    const nowSec = 1_700_000_000;
    const { token } = signDemoToken(DEMO_TENANT_ID, TEST_SECRET, nowSec);
    const [payloadB64, sigB64] = token.slice(DEMO_TOKEN_PREFIX.length).split('.');

    // Tampered payload
    const fakePayloadB64 = Buffer.from(
      JSON.stringify({
        sub: '99999999-2222-4333-8444-555555555555',
        iat: nowSec,
        exp: nowSec + 3600,
        scope: DEMO_TOKEN_SCOPE,
      }),
      'utf8',
    ).toString('base64url');
    assert.equal(
      verifyDemoToken(`${DEMO_TOKEN_PREFIX}${fakePayloadB64}.${sigB64}`, TEST_SECRET, nowSec).valid,
      false,
    );

    // Tampered signature
    const flipped = sigB64.slice(0, -1) + (sigB64.endsWith('A') ? 'B' : 'A');
    assert.equal(
      verifyDemoToken(`${DEMO_TOKEN_PREFIX}${payloadB64}.${flipped}`, TEST_SECRET, nowSec).valid,
      false,
    );

    // Wrong secret
    assert.equal(verifyDemoToken(token, OTHER_SECRET, nowSec).valid, false);

    // Expired
    assert.equal(verifyDemoToken(token, TEST_SECRET, nowSec + DEMO_TOKEN_TTL_SECONDS).valid, false);

    // Issued in future beyond clock skew
    assert.equal(verifyDemoToken(token, TEST_SECRET, nowSec - 120).valid, false);
  });

  it('rejects unexpected claims, wrong scope, short secret, and prefix confusion', () => {
    const nowSec = 1_700_000_000;

    // Extra claim signed with real secret
    const extraPayloadB64 = Buffer.from(
      JSON.stringify({
        sub: DEMO_TENANT_ID,
        iat: nowSec,
        exp: nowSec + 3600,
        scope: DEMO_TOKEN_SCOPE,
        role: 'admin',
      }),
      'utf8',
    ).toString('base64url');
    const extraSig = crypto
      .createHmac('sha256', TEST_SECRET)
      .update(`${DEMO_TOKEN_PREFIX}${extraPayloadB64}`, 'utf8')
      .digest('base64url');
    assert.equal(
      verifyDemoToken(`${DEMO_TOKEN_PREFIX}${extraPayloadB64}.${extraSig}`, TEST_SECRET, nowSec)
        .valid,
      false,
    );

    // Wrong scope
    const badScopeB64 = Buffer.from(
      JSON.stringify({
        sub: DEMO_TENANT_ID,
        iat: nowSec,
        exp: nowSec + 3600,
        scope: 'admin',
      }),
      'utf8',
    ).toString('base64url');
    const badScopeSig = crypto
      .createHmac('sha256', TEST_SECRET)
      .update(`${DEMO_TOKEN_PREFIX}${badScopeB64}`, 'utf8')
      .digest('base64url');
    assert.equal(
      verifyDemoToken(`${DEMO_TOKEN_PREFIX}${badScopeB64}.${badScopeSig}`, TEST_SECRET, nowSec)
        .valid,
      false,
    );

    // Short secret fails closed
    assert.throws(() => signDemoToken(DEMO_TENANT_ID, 'too-short', nowSec));
    const { token } = signDemoToken(DEMO_TENANT_ID, TEST_SECRET, nowSec);
    assert.equal(verifyDemoToken(token, 'too-short', nowSec).valid, false);

    // Prefix confusion & malformed shapes
    assert.equal(verifyDemoToken('rnt_demo.onlyone', TEST_SECRET, nowSec).valid, false);
    assert.equal(verifyDemoToken('rnt_demo.a.b.c', TEST_SECRET, nowSec).valid, false);
    assert.equal(verifyDemoToken('eyJhbGciOiJIUzI1NiJ9.a.b', TEST_SECRET, nowSec).valid, false);
    assert.equal(isDemoTokenString('eyJhbGciOiJIUzI1NiJ9.a.b'), false);
  });
});

describe('demo default-deny middleware & auth routing', () => {
  it('blocks every non-GET/HEAD/OPTIONS method for demo sessions with 403', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE', 'TRACE']) {
      let nextCalled = false;
      const req = { method, isDemo: true } as AuthRequest;
      const mock = makeMockRes();
      blockDemoWrites(req, mock.res, (() => {
        nextCalled = true;
      }) as NextFunction);
      assert.equal(nextCalled, false, `Expected ${method} to be blocked for demo`);
      assert.equal(mock.getStatus(), 403);
      assert.deepEqual(mock.getBody(), { error: DEMO_READ_ONLY_MESSAGE });
    }
  });

  it('allows GET, HEAD, and OPTIONS for demo sessions and all methods for real users', () => {
    for (const method of ['GET', 'HEAD', 'OPTIONS']) {
      let nextCalled = false;
      const req = { method, isDemo: true } as AuthRequest;
      const mock = makeMockRes();
      blockDemoWrites(req, mock.res, (() => {
        nextCalled = true;
      }) as NextFunction);
      assert.equal(nextCalled, true, `Expected ${method} to be allowed for demo`);
    }

    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      let nextCalled = false;
      const req = { method, isDemo: false } as AuthRequest;
      const mock = makeMockRes();
      blockDemoWrites(req, mock.res, (() => {
        nextCalled = true;
      }) as NextFunction);
      assert.equal(nextCalled, true, `Expected ${method} to be allowed for real user`);
    }
  });

  it('rejects malformed rnt_demo.* tokens at requireAuth with 401 without falling through', async () => {
    const prevEnabled = process.env.DEMO_ENABLED;
    const prevSecret = process.env.DEMO_TOKEN_SECRET;
    process.env.DEMO_ENABLED = 'true';
    process.env.DEMO_TOKEN_SECRET = TEST_SECRET;
    try {
      let nextCalled = false;
      const req = {
        method: 'GET',
        headers: { authorization: 'Bearer rnt_demo.tampered.sig' },
      } as AuthRequest;
      const mock = makeMockRes();
      await requireAuth(req, mock.res, (() => {
        nextCalled = true;
      }) as NextFunction);
      assert.equal(nextCalled, false);
      assert.equal(mock.getStatus(), 401);
    } finally {
      if (prevEnabled === undefined) delete process.env.DEMO_ENABLED;
      else process.env.DEMO_ENABLED = prevEnabled;
      if (prevSecret === undefined) delete process.env.DEMO_TOKEN_SECRET;
      else process.env.DEMO_TOKEN_SECRET = prevSecret;
    }
  });
});

describe('demo secret, cron verification, and lazy reset guards', () => {
  it('compares cron secrets in constant time and rejects empty/mismatched values', () => {
    assert.equal(verifyCronSecret('my-secret-value', 'my-secret-value'), true);
    assert.equal(verifyCronSecret('my-secret-valu', 'my-secret-value'), false);
    assert.equal(verifyCronSecret('wrong-secret-val', 'my-secret-value'), false);
    assert.equal(verifyCronSecret('', 'my-secret-value'), false);
    assert.equal(verifyCronSecret('anything', undefined), false);
  });

  it('detects stale lazy-reset timestamps accurately (6-hour threshold)', () => {
    const nowMs = 1_700_000_000_000;
    assert.equal(isDemoResetStale(null, nowMs), true);
    assert.equal(isDemoResetStale('not-a-date', nowMs), true);
    assert.equal(isDemoResetStale(new Date(nowMs - DEMO_RESET_INTERVAL_MS + 60_000).toISOString(), nowMs), false);
    assert.equal(isDemoResetStale(new Date(nowMs - DEMO_RESET_INTERVAL_MS - 1_000).toISOString(), nowMs), true);
  });

  it('fails closed without naming env vars when DEMO_ENABLED=false or secret is missing/short', async () => {
    const prevEnabled = process.env.DEMO_ENABLED;
    const prevSecret = process.env.DEMO_TOKEN_SECRET;
    try {
      delete process.env.DEMO_ENABLED;
      delete process.env.DEMO_TOKEN_SECRET;
      await assert.rejects(
        () => mintDemoSession(),
        (err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          assert.equal(msg, DEMO_UNAVAILABLE_MESSAGE);
          assert.equal(/DEMO_ENABLED|DEMO_TOKEN_SECRET|SUPABASE/i.test(msg), false);
          return true;
        },
      );

      process.env.DEMO_ENABLED = 'true';
      process.env.DEMO_TOKEN_SECRET = 'short-secret';
      assert.equal(getDemoTokenSecret(), null);
      await assert.rejects(
        () => mintDemoSession(),
        (err: unknown) => {
          const msg = err instanceof Error ? err.message : String(err);
          assert.equal(msg, DEMO_UNAVAILABLE_MESSAGE);
          assert.equal(/DEMO_ENABLED|DEMO_TOKEN_SECRET|SUPABASE/i.test(msg), false);
          return true;
        },
      );
    } finally {
      if (prevEnabled === undefined) delete process.env.DEMO_ENABLED;
      else process.env.DEMO_ENABLED = prevEnabled;
      if (prevSecret === undefined) delete process.env.DEMO_TOKEN_SECRET;
      else process.env.DEMO_TOKEN_SECRET = prevSecret;
    }
  });
});

describe('demo seed data math parity & profile sanitization', () => {
  it('matches exact ledger and GST figures with SAC blank and fictional GSTIN', () => {
    const fixedNow = new Date('2026-12-24T10:00:00.000Z');
    const plan = buildDemoSeedPlan(DEMO_TENANT_ID, fixedNow);

    assert.equal(plan.profile.is_demo, true);
    assert.equal(plan.profile.business_name, DEMO_BUSINESS_NAME);
    assert.equal(plan.profile.business_state, DEMO_BUSINESS_STATE);
    assert.equal(plan.profile.tax_id, DEMO_SAMPLE_GSTIN);
    assert.equal(plan.profile.sac_code, null);
    assert.equal(plan.categories.length, 4);
    assert.equal(plan.assets.length, 7);
    assert.equal(plan.assets.filter((a) => a.status === 'Rented').length, 2);
    assert.equal(plan.assets.filter((a) => a.status === 'Available').length, 4);
    assert.equal(plan.assets.filter((a) => a.status === 'Maintenance').length, 1);
    assert.equal(plan.customers.length, 3);
    assert.ok(plan.customers.every((c) => c.email.endsWith('.example')));

    // Live booking: (3500+1200)*3 = 14100 + 900 insurance = 15000 + 2700 GST (1350+1350) = 17700
    assert.equal(plan.liveBooking.subtotal, 14100);
    assert.equal(plan.liveBooking.tax_amount, 2700);
    assert.equal(plan.liveBooking.total_amount, 17700);
    const liveLedger = summarizePayments(plan.liveBooking.ledger);
    assert.equal(liveLedger.totalCharged, 17700);
    assert.equal(liveLedger.collected, 7000);
    assert.equal(liveLedger.amountDue, 10700);
    assert.equal(liveLedger.depositHeld, 10000);
    assert.equal(liveLedger.depositBalance, 10000);

    // Settled booking: (2000+900)*3 = 8700 + 200 delivery - 400 discount = 8500 + 1530 GST (765+765) = 10030
    assert.equal(plan.settledBooking.subtotal, 8700);
    assert.equal(plan.settledBooking.discount, 400);
    assert.equal(plan.settledBooking.tax_amount, 1530);
    assert.equal(plan.settledBooking.total_amount, 10030);
    const settledLedger = summarizePayments(plan.settledBooking.ledger);
    assert.equal(settledLedger.totalCharged, 10030);
    assert.equal(settledLedger.collected, 10030);
    assert.equal(settledLedger.amountDue, 0);
    assert.equal(settledLedger.depositHeld, 5000);
    assert.equal(settledLedger.depositRefunded, 5000);
    assert.equal(settledLedger.depositBalance, 0);
  });

  it('sanitizes demo profile response to omit reset internals and expose is_demo: true', () => {
    const plan = buildDemoSeedPlan(DEMO_TENANT_ID);
    const sanitized = sanitizeDemoProfileResponse({
      ...(plan.profile as Required<typeof plan.profile>),
      created_at: null,
    } as Parameters<typeof sanitizeDemoProfileResponse>[0]);

    assert.ok(sanitized);
    assert.equal(sanitized.is_demo, true);
    assert.equal(sanitized.sac_code, null);
    assert.equal('demo_last_reset_at' in sanitized, false);
    assert.equal('email' in sanitized, false);
  });
});
