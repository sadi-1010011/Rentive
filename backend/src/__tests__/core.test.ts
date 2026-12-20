import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import {
  getPlanAmountPaise,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpay.service';
import { escapeEmailHtml } from '../services/email.service';
import { summarizePayments } from '../services/booking.service';

describe('pagination utils', () => {
  it('returns null when neither page nor limit is supplied', () => {
    assert.equal(parsePagination({}), null);
    assert.equal(parsePagination({ search: 'sony' }), null);
    assert.equal(parsePagination({ page: '', limit: '' }), null);
  });

  it('parses valid page and limit values with safe bounds', () => {
    assert.deepEqual(parsePagination({ page: '2', limit: '12' }), {
      page: 2,
      limit: 12,
      from: 12,
      to: 23,
    });
    assert.deepEqual(parsePagination({ page: '-5', limit: '999' }, 12, 100), {
      page: 1,
      limit: 100,
      from: 0,
      to: 99,
    });
  });

  it('builds paginated response metadata accurately', () => {
    const res = buildPaginatedResponse(['a', 'b'], 25, {
      page: 2,
      limit: 12,
      from: 12,
      to: 23,
    });
    assert.deepEqual(res.meta, {
      page: 2,
      limit: 12,
      total: 25,
      totalPages: 3,
      hasMore: true,
    });

    const last = buildPaginatedResponse(['z'], 25, {
      page: 3,
      limit: 12,
      from: 24,
      to: 35,
    });
    assert.equal(last.meta.hasMore, false);
  });

  it('sanitizes PostgREST special characters and caps length', () => {
    assert.equal(sanitizeSearchQuery('  Sony(A7),%III*  '), 'SonyA7III');
    assert.equal(sanitizeSearchQuery(123), '');
    assert.equal(sanitizeSearchQuery('a'.repeat(120)).length, 80);
  });
});

describe('razorpay service', () => {
  it('computes authoritative server-side plan amounts in paise', () => {
    assert.equal(getPlanAmountPaise('starter', 'monthly'), 999 * 100);
    assert.equal(getPlanAmountPaise('starter', 'annual'), 799 * 12 * 100);
    assert.equal(getPlanAmountPaise('growth', 'monthly'), 2499 * 100);
    assert.equal(getPlanAmountPaise('growth', 'annual'), 1999 * 12 * 100);
    assert.equal(getPlanAmountPaise('business', 'monthly'), 4999 * 100);
    assert.equal(getPlanAmountPaise('business', 'annual'), 3999 * 12 * 100);
  });

  it('verifies Razorpay payment signatures with timing-safe HMAC', () => {
    const secret = 'test_key_secret';
    const orderId = 'order_ABC123';
    const paymentId = 'pay_XYZ789';
    const validSig = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, validSig, secret), true);
    assert.equal(verifyRazorpayPaymentSignature(orderId, paymentId, 'bad_sig', secret), false);
    assert.equal(verifyRazorpayPaymentSignature('', paymentId, validSig, secret), false);
  });

  it('verifies Razorpay webhook signatures against raw body', () => {
    const secret = 'test_webhook_secret';
    const rawBody = JSON.stringify({ event: 'payment.captured' });
    const validSig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    assert.equal(verifyRazorpayWebhookSignature(rawBody, validSig, secret), true);
    assert.equal(verifyRazorpayWebhookSignature(`${rawBody} `, validSig, secret), false);
    assert.equal(verifyRazorpayWebhookSignature(rawBody, validSig, ''), false);
  });
});

describe('email service', () => {
  it('escapes HTML special characters in email content', () => {
    assert.equal(
      escapeEmailHtml(`<script>alert("x&y'z")</script>`),
      '&lt;script&gt;alert(&quot;x&amp;y&#39;z&quot;)&lt;/script&gt;',
    );
    assert.equal(escapeEmailHtml(null), '');
  });
});

describe('payment ledger summary', () => {
  it('sums rent paid, deposits, refunds, and extra fees accurately', () => {
    const summary = summarizePayments([
      { amount: 1000, kind: 'advance' },
      { amount: 1500.5, kind: 'balance' },
      { amount: 500, kind: 'deposit_hold' },
      { amount: 150, kind: 'damage_fee' },
      { amount: 200, kind: 'deposit_refund' },
      { amount: 100, kind: 'late_fee' },
      { amount: -50, kind: 'advance' },
    ]);

    assert.deepEqual(summary, {
      rentPaid: 2500.5,
      depositHeld: 500,
      depositRefunded: 200,
      depositBalance: 150,
      damageFees: 150,
      lateFees: 100,
      extraFees: 250,
    });
  });

  it('clamps depositBalance to zero when deductions exceed deposit held', () => {
    const summary = summarizePayments([
      { amount: 300, kind: 'deposit_hold' },
      { amount: 500, kind: 'damage_fee' },
    ]);
    assert.equal(summary.depositBalance, 0);
  });
});
