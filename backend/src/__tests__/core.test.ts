import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildPaginatedResponse,
  parsePagination,
  sanitizeSearchQuery,
} from '../utils/pagination';
import {
  PAYMENTS_UNAVAILABLE_MESSAGE,
  buildWebhookEventKey,
  computeNextPeriodEnd,
  getPlanAmountPaise,
  resolveEffectiveSubscriptionStatus,
  sanitizePaymentFailureReason,
  validateCapturedPayment,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/razorpay.service';
import { escapeEmailHtml } from '../services/email.service';
import {
  computeTopYieldingAssets,
  sumCollectedRevenueInWindow,
} from '../services/analytics.service';
import { formatCurrency, formatDate } from '../utils/format';
import { validatePrivateDocumentPath } from '../controllers/customer.controller';
import {
  resolveGstState,
  resolveTaxType,
  validateCanonicalIndianState,
  validateSacCode,
  validateTaxId,
} from '../utils/gst';
import {
  evaluateBookingAssetsForTransition,
  isRevenueCollectionKind,
  summarizePayments,
  validateLedgerEntry,
  validateLedgerReversal,
} from '../services/booking.service';
import { evaluateAssetDeletionBlockers } from '../services/assetStatus.service';
import { calculateLateFee } from '../services/lateFee.service';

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

  it('derives stable webhook idempotency keys', () => {
    assert.equal(
      buildWebhookEventKey('evt_12345', 'payment.captured', 'pay_abc'),
      'evt_12345',
    );
    assert.equal(
      buildWebhookEventKey('   ', 'payment.captured', 'pay_abc'),
      'payment.captured:pay_abc',
    );
    assert.equal(buildWebhookEventKey(undefined, 'payment.failed', null), 'payment.failed:unknown');
  });

  it('validates captured payment currency, amount, plan, and pending order match', () => {
    const valid = validateCapturedPayment(
      {
        id: 'pay_1',
        order_id: 'order_1',
        amount: 2499 * 100,
        currency: 'INR',
        notes: { tenant_id: 'tenant-1', plan_id: 'growth', billing_cycle: 'monthly' },
      },
      {
        pending_order_id: 'order_1',
        pending_plan_id: 'growth',
        pending_billing_cycle: 'monthly',
        pending_amount_paise: 2499 * 100,
      },
    );
    assert.deepEqual(valid, {
      valid: true,
      tenantId: 'tenant-1',
      planId: 'growth',
      billingCycle: 'monthly',
      amountPaise: 2499 * 100,
      currency: 'INR',
    });

    assert.equal(
      validateCapturedPayment({
        id: 'pay_2',
        order_id: 'order_2',
        amount: 100,
        currency: 'INR',
        notes: { tenant_id: 'tenant-1', plan_id: 'growth', billing_cycle: 'monthly' },
      }).valid,
      false,
    );

    assert.equal(
      validateCapturedPayment({
        id: 'pay_3',
        order_id: 'order_3',
        amount: 999 * 100,
        currency: 'USD',
        notes: { tenant_id: 'tenant-1', plan_id: 'starter', billing_cycle: 'monthly' },
      }).valid,
      false,
    );

    assert.equal(
      validateCapturedPayment({
        id: 'pay_4',
        order_id: 'order_4',
        amount: 999 * 100,
        currency: 'INR',
        notes: { plan_id: 'starter', billing_cycle: 'monthly' },
      }).valid,
      false,
    );

    // Mismatched metadata against tracked pending order is rejected
    assert.equal(
      validateCapturedPayment(
        {
          id: 'pay_5',
          order_id: 'order_5',
          amount: 999 * 100,
          currency: 'INR',
          notes: { tenant_id: 'tenant-1', plan_id: 'starter', billing_cycle: 'monthly' },
        },
        {
          pending_order_id: 'order_5',
          pending_plan_id: 'growth',
          pending_billing_cycle: 'monthly',
          pending_amount_paise: 2499 * 100,
        },
      ).valid,
      false,
    );
  });

  it('computes renewal period ends and resolves expired statuses accurately', () => {
    const now = new Date('2026-12-24T00:00:00.000Z');
    const monthly = computeNextPeriodEnd('monthly', null, now);
    assert.equal(monthly, '2027-01-24T00:00:00.000Z');

    const annual = computeNextPeriodEnd('annual', '2027-01-10T00:00:00.000Z', now);
    assert.equal(annual, '2028-01-10T00:00:00.000Z');

    assert.equal(
      resolveEffectiveSubscriptionStatus(
        { status: 'trialing', trial_ends_at: '2026-12-23T23:59:59.000Z' },
        now,
      ),
      'expired',
    );
    assert.equal(
      resolveEffectiveSubscriptionStatus(
        { status: 'active', current_period_end: '2026-12-20T00:00:00.000Z' },
        now,
      ),
      'expired',
    );
    assert.equal(
      resolveEffectiveSubscriptionStatus(
        { status: 'active', current_period_end: '2027-01-20T00:00:00.000Z' },
        now,
      ),
      'active',
    );
  });

  it('never leaks internal env names or secrets in client-facing payment messages', () => {
    assert.doesNotMatch(
      PAYMENTS_UNAVAILABLE_MESSAGE,
      /RAZORPAY|KEY_ID|KEY_SECRET|WEBHOOK_SECRET|\.env/i,
    );
    assert.equal(sanitizePaymentFailureReason(''), sanitizePaymentFailureReason(null));
    assert.equal(
      sanitizePaymentFailureReason('Missing RAZORPAY_KEY_SECRET in .env'),
      sanitizePaymentFailureReason(null),
    );
    assert.equal(
      sanitizePaymentFailureReason('Card declined due to insufficient funds.'),
      'Card declined due to insufficient funds.',
    );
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
  it('computes the required settlement scenario to the exact rupee', () => {
    const baseEntries = [
      { id: 'p1', amount: 2950, kind: 'rent_charge', direction: 1, reversal_of: null },
      { id: 'p2', amount: 5000, kind: 'deposit_hold', direction: 1, reversal_of: null },
      { id: 'p3', amount: 1000, kind: 'balance', direction: 1, reversal_of: null },
      { id: 'p4', amount: 500, kind: 'late_fee', direction: 1, reversal_of: null },
      { id: 'p5', amount: 750, kind: 'damage_fee', direction: 1, reversal_of: null },
    ];

    const before = summarizePayments(baseEntries);
    assert.equal(before.rentCharged, 2950);
    assert.equal(before.lateFees, 500);
    assert.equal(before.damageFees, 750);
    assert.equal(before.extraFees, 1250);
    assert.equal(before.totalCharged, 4200);
    assert.equal(before.paymentsCollected, 1000);
    assert.equal(before.depositApplied, 0);
    assert.equal(before.collected, 1000);
    assert.equal(before.amountDue, 3200);
    assert.equal(before.overpaid, 0);
    assert.equal(before.depositHeld, 5000);
    assert.equal(before.depositRefunded, 0);
    assert.equal(before.depositBalance, 5000);

    const after = summarizePayments([
      ...baseEntries,
      { id: 'p6', amount: 3200, kind: 'deposit_applied', direction: 1, reversal_of: null },
    ]);
    assert.equal(after.totalCharged, 4200);
    assert.equal(after.collected, 4200);
    assert.equal(after.amountDue, 0);
    assert.equal(after.depositBalance, 1800);
  });

  it('sums rent paid, deposits, refunds, and extra fees accurately without deducting damage fees from deposit', () => {
    const summary = summarizePayments([
      { amount: 1000, kind: 'advance' },
      { amount: 1500.5, kind: 'balance' },
      { amount: 500, kind: 'deposit_hold' },
      { amount: 150, kind: 'damage_fee' },
      { amount: 200, kind: 'deposit_refund' },
      { amount: 100, kind: 'late_fee' },
      { amount: -50, kind: 'advance' },
    ]);

    assert.equal(summary.paymentsCollected, 2500.5);
    assert.equal(summary.collected, 2500.5);
    assert.equal(summary.depositHeld, 500);
    assert.equal(summary.depositRefunded, 200);
    assert.equal(summary.depositBalance, 300);
    assert.equal(summary.damageFees, 150);
    assert.equal(summary.lateFees, 100);
    assert.equal(summary.extraFees, 250);
  });

  it('clamps depositBalance to zero when refunded and applied exceed deposit held', () => {
    const summary = summarizePayments([
      { amount: 300, kind: 'deposit_hold' },
      { amount: 500, kind: 'deposit_applied' },
    ]);
    assert.equal(summary.depositBalance, 0);
  });

  it('uses integer paise arithmetic so 0.1 + 0.2 equals exactly 0.3', () => {
    const summary = summarizePayments([
      { amount: 0.1, kind: 'balance' },
      { amount: 0.2, kind: 'balance' },
      { amount: 0.1, kind: 'late_fee' },
      { amount: 0.2, kind: 'damage_fee' },
    ]);
    assert.equal(summary.paymentsCollected, 0.3);
    assert.equal(summary.collected, 0.3);
    assert.equal(summary.extraFees, 0.3);
    assert.equal(summary.totalCharged, 0.3);
    assert.equal(summary.amountDue, 0);
  });

  it('supports rent_credit and deposit_refund without distorting collected revenue', () => {
    const summary = summarizePayments([
      { amount: 3000, kind: 'rent_charge' },
      { amount: 1000, kind: 'rent_credit' },
      { amount: 1000, kind: 'advance' },
      { amount: 2000, kind: 'deposit_hold' },
      { amount: 500, kind: 'deposit_refund' },
    ]);
    assert.equal(summary.rentCharged, 2000);
    assert.equal(summary.collected, 1000);
    assert.equal(summary.amountDue, 1000);
    assert.equal(summary.depositBalance, 1500);
    assert.equal(isRevenueCollectionKind('advance'), true);
    assert.equal(isRevenueCollectionKind('balance'), true);
    assert.equal(isRevenueCollectionKind('deposit_applied'), true);
    assert.equal(isRevenueCollectionKind('deposit_hold'), false);
    assert.equal(isRevenueCollectionKind('deposit_refund'), false);
    assert.equal(isRevenueCollectionKind('rent_charge'), false);
    assert.equal(isRevenueCollectionKind('late_fee'), false);
    assert.equal(isRevenueCollectionKind('damage_fee'), false);
  });

  it('handles append-only reversals for balance and deposit_applied entries', () => {
    const afterBalanceReversal = summarizePayments([
      { id: 'r1', amount: 2000, kind: 'rent_charge', direction: 1, reversal_of: null },
      { id: 'b1', amount: 1000, kind: 'balance', direction: 1, reversal_of: null },
      { id: 'b1-rev', amount: 1000, kind: 'balance', direction: -1, reversal_of: 'b1' },
    ]);
    assert.equal(afterBalanceReversal.collected, 0);
    assert.equal(afterBalanceReversal.amountDue, 2000);

    const afterDepositAppliedReversal = summarizePayments([
      { id: 'r1', amount: 3200, kind: 'rent_charge', direction: 1, reversal_of: null },
      { id: 'd1', amount: 5000, kind: 'deposit_hold', direction: 1, reversal_of: null },
      { id: 'a1', amount: 3200, kind: 'deposit_applied', direction: 1, reversal_of: null },
      { id: 'a1-rev', amount: 3200, kind: 'deposit_applied', direction: -1, reversal_of: 'a1' },
    ]);
    assert.equal(afterDepositAppliedReversal.collected, 0);
    assert.equal(afterDepositAppliedReversal.amountDue, 3200);
    assert.equal(afterDepositAppliedReversal.depositBalance, 5000);
  });

  it('validates deposit application, refund, and reversal guards', () => {
    const entries = [
      { id: 'r1', amount: 2000, kind: 'rent_charge', direction: 1, reversal_of: null },
      { id: 'd1', amount: 1500, kind: 'deposit_hold', direction: 1, reversal_of: null },
      { id: 'a1', amount: 1000, kind: 'deposit_applied', direction: 1, reversal_of: null },
      { id: 'a1-rev', amount: 1000, kind: 'deposit_applied', direction: -1, reversal_of: 'a1' },
    ];
    const summary = summarizePayments(entries);
    // depositBalance is 1500, amountDue is 2000
    assert.throws(
      () => validateLedgerEntry(summary, 'deposit_applied', 1600),
      /exceeds refundable deposit balance/i,
    );
    assert.throws(
      () => validateLedgerEntry(summary, 'deposit_refund', 1600),
      /exceeds refundable deposit balance/i,
    );

    const partialEntries = [
      { id: 'r1', amount: 500, kind: 'rent_charge', direction: 1, reversal_of: null },
      { id: 'd1', amount: 1500, kind: 'deposit_hold', direction: 1, reversal_of: null },
    ];
    assert.throws(
      () => validateLedgerEntry(summarizePayments(partialEntries), 'deposit_applied', 600),
      /exceeds current balance due/i,
    );

    // Double reversal rejected
    assert.throws(() => validateLedgerReversal(entries, entries[2]), /already been reversed/i);
    // Reversing a reversal rejected
    assert.throws(() => validateLedgerReversal(entries, entries[3]), /Cannot reverse a reversal/i);
    // Reversing a system rent_charge rejected
    assert.throws(() => validateLedgerReversal(entries, entries[0]), /System charge entries/i);

    // Reversing deposit_hold when depositBalance < original.amount rejected
    const spentHoldEntries = [
      { id: 'r1', amount: 1000, kind: 'rent_charge', direction: 1, reversal_of: null },
      { id: 'd1', amount: 1500, kind: 'deposit_hold', direction: 1, reversal_of: null },
      { id: 'a1', amount: 1000, kind: 'deposit_applied', direction: 1, reversal_of: null },
    ];
    assert.throws(
      () => validateLedgerReversal(spentHoldEntries, spentHoldEntries[1]),
      /Cannot reverse deposit hold/i,
    );
  });

  it('aggregates collected revenue strictly by paid_at, signed by direction, excluding non-revenue kinds', () => {
    const windowStart = new Date('2026-12-01T00:00:00Z').getTime();
    const windowEnd = new Date('2026-12-31T23:59:59Z').getTime();

    const rows = [
      // Inside window — counted
      { amount: 1000, kind: 'advance', direction: 1, paid_at: '2026-12-05T10:00:00Z' },
      { amount: 500, kind: 'balance', direction: 1, paid_at: '2026-12-10T10:00:00Z' },
      { amount: 3200, kind: 'deposit_applied', direction: 1, paid_at: '2026-12-15T10:00:00Z' },
      // Reversal inside window — reduces collected revenue on reversal paid_at
      { amount: 500, kind: 'balance', direction: -1, paid_at: '2026-12-18T10:00:00Z' },
      // Inside window — excluded (non-collection kinds)
      { amount: 5000, kind: 'deposit_hold', direction: 1, paid_at: '2026-12-05T10:00:00Z' },
      { amount: 1800, kind: 'deposit_refund', direction: 1, paid_at: '2026-12-20T10:00:00Z' },
      { amount: 2950, kind: 'rent_charge', direction: 1, paid_at: '2026-12-05T10:00:00Z' },
      { amount: 500, kind: 'late_fee', direction: 1, paid_at: '2026-12-12T10:00:00Z' },
      { amount: 750, kind: 'damage_fee', direction: 1, paid_at: '2026-12-12T10:00:00Z' },
      // Outside window — excluded
      { amount: 9000, kind: 'advance', direction: 1, paid_at: '2026-11-20T10:00:00Z' },
    ];

    assert.equal(sumCollectedRevenueInWindow(rows, windowStart, windowEnd), 4200);
  });
});

describe('asset deletion guard', () => {
  it('allows deletion when asset has only cancelled bookings and completed maintenance logs', () => {
    const result = evaluateAssetDeletionBlockers({
      assetName: 'Sony FX3',
      bookings: [
        {
          id: '11111111-2222-3333-4444-555555555555',
          status: 'Cancelled',
          start_date: '2026-12-20T00:00:00Z',
          end_date: '2026-12-22T00:00:00Z',
          customerName: 'Asha',
        },
      ],
      maintenanceLogs: [
        { id: 'm1', description: 'Lens clean', status: 'Completed', date: '2026-12-01' },
      ],
    });

    assert.equal(result.canDelete, true);
    assert.equal(result.blockingBookings.length, 0);
    assert.equal(result.blockingMaintenance.length, 0);
    assert.equal(result.message, null);
  });

  it('blocks deletion for any non-cancelled booking (including Ready for Pickup and Completed) and names it', () => {
    const live = evaluateAssetDeletionBlockers({
      assetName: 'Sony A7IV',
      bookings: [
        {
          id: '8af55397-8558-40ac-9208-d222c5c58c76',
          status: 'Ready for Pickup',
          start_date: '2026-12-22T12:00:00Z',
          end_date: '2026-12-23T12:00:00Z',
          customerName: 'RETEST Customer',
        },
      ],
      maintenanceLogs: [],
    });

    assert.equal(live.canDelete, false);
    assert.equal(live.blockingBookings.length, 1);
    assert.equal(live.blockingBookings[0].reference, '#8AF55397');
    assert.match(live.message || '', /#8AF55397/);
    assert.match(live.message || '', /RETEST Customer/);
    assert.match(live.message || '', /Ready for Pickup/);
    assert.match(live.message || '', /Archive it instead/i);

    const completed = evaluateAssetDeletionBlockers({
      assetName: 'Sony A7IV',
      bookings: [
        {
          id: '3100b4e3-0277-4203-90c0-e9bbe445f622',
          status: 'Completed',
          start_date: '2026-12-20T12:00:00Z',
          end_date: '2026-12-21T12:00:00Z',
          customerName: 'Past Client',
        },
      ],
      maintenanceLogs: [],
    });

    assert.equal(completed.canDelete, false);
    assert.match(completed.message || '', /#3100B4E3/);
    assert.match(completed.message || '', /Completed/);
  });

  it('blocks deletion for open maintenance tickets including null status', () => {
    const result = evaluateAssetDeletionBlockers({
      assetName: 'Aputure 600D',
      bookings: [],
      maintenanceLogs: [
        { id: 'm1', description: 'Replace ballast fan', status: 'Pending', date: '2026-12-22' },
        { id: 'm2', description: 'Old check', status: 'Completed', date: '2026-11-01' },
        { id: 'm3', description: 'Cable repair', status: null, date: '2026-12-23' },
      ],
    });

    assert.equal(result.canDelete, false);
    assert.equal(result.blockingMaintenance.length, 2);
    assert.match(result.message || '', /2 open maintenance tickets/i);
    assert.match(result.message || '', /Replace ballast fan/);
  });

  it('deduplicates blocking bookings and combines booking and maintenance reasons', () => {
    const id = '43c11007-9ef0-4254-8137-eb9cde20feaa';
    const result = evaluateAssetDeletionBlockers({
      assetName: 'DJI RS4',
      bookings: [
        { id, status: 'Active', start_date: '2026-12-20', end_date: '2026-12-22', customerName: 'Ria' },
        { id, status: 'Active', start_date: '2026-12-20', end_date: '2026-12-22', customerName: 'Ria' },
      ],
      maintenanceLogs: [
        { id: 'm1', description: 'Motor calibration', status: 'Pending', date: '2026-12-22' },
      ],
    });

    assert.equal(result.canDelete, false);
    assert.equal(result.blockingBookings.length, 1);
    assert.equal(result.blockingMaintenance.length, 1);
    assert.match(result.message || '', /#43C11007/);
    assert.match(result.message || '', /Motor calibration/);
  });
});

describe('handover and return asset guard', () => {
  it('blocks handover and return for orphaned bookings with missing/deleted assets', () => {
    const handoverEmpty = evaluateBookingAssetsForTransition([], 'Active');
    assert.equal(handoverEmpty.allowed, false);
    assert.match(handoverEmpty.reason || '', /deleted or is missing/i);

    const deliveryNull = evaluateBookingAssetsForTransition(
      [{ asset_id: 'a1', asset: null }],
      'Out for Delivery',
    );
    assert.equal(deliveryNull.allowed, false);

    const returnEmpty = evaluateBookingAssetsForTransition([], 'Completed');
    assert.equal(returnEmpty.allowed, false);
    assert.match(returnEmpty.reason || '', /deleted or is missing/i);
  });

  it('blocks handover and return when any linked asset is archived', () => {
    const archivedRows = [
      { asset_id: 'a1', asset: { id: 'a1', name: 'Canon R5', status: 'Available' } },
      { asset_id: 'a2', asset: { id: 'a2', name: 'RF 24-70mm', status: 'Archived' } },
    ];

    const handover = evaluateBookingAssetsForTransition(archivedRows, 'Active');
    assert.equal(handover.allowed, false);
    assert.match(handover.reason || '', /RF 24-70mm/);
    assert.match(handover.reason || '', /archived/i);

    const ret = evaluateBookingAssetsForTransition(archivedRows, 'Completed');
    assert.equal(ret.allowed, false);
    assert.match(ret.reason || '', /RF 24-70mm/);
  });

  it('allows cancellation of orphaned/archived bookings and allows normal active transitions', () => {
    assert.equal(evaluateBookingAssetsForTransition([], 'Cancelled').allowed, true);
    assert.equal(
      evaluateBookingAssetsForTransition(
        [{ asset_id: 'a1', asset: { id: 'a1', name: 'Canon R5', status: 'Available' } }],
        'Active',
      ).allowed,
      true,
    );
    assert.equal(
      evaluateBookingAssetsForTransition(
        [{ asset_id: 'a1', asset: { id: 'a1', name: 'Canon R5', status: 'Rented' } }],
        'Completed',
      ).allowed,
      true,
    );
  });
});

describe('late fee calculation (backend parity)', () => {
  it('returns 0 within 60-minute grace period after 12:00 PM local scheduled return', () => {
    const endDate = new Date(2026, 11, 20, 12, 0, 0);
    const onTime = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 12, 0, 0),
      dailyRateSum: 2400,
    });
    assert.equal(onTime.isLate, false);
    assert.equal(onTime.calculatedFee, 0);

    const withinGrace = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 13, 0, 0),
      dailyRateSum: 2400,
    });
    assert.equal(withinGrace.isLate, false);
    assert.equal(withinGrace.calculatedFee, 0);
  });

  it('prorates hourly using ceil(billable hours) and rounds to nearest whole rupee', () => {
    const endDate = new Date(2026, 11, 20, 12, 0, 0);
    const late = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 14, 30, 0),
      dailyRateSum: 2500,
    });
    assert.equal(late.isLate, true);
    assert.equal(late.billableOverdueHours, 2);
    assert.equal(late.calculatedFee, 208);
  });
});

describe('format utils & top yielding assets', () => {
  it('formats currency with Indian grouping and dates as "5 Jan 2027"', () => {
    assert.equal(formatCurrency(1950), '₹1,950');
    assert.equal(formatCurrency(1999999), '₹19,99,999');
    assert.equal(formatCurrency(-45.5), '-₹45.5');
    assert.equal(formatCurrency(2500.0), '₹2,500');
    assert.equal(formatDate('2027-01-05'), '5 Jan 2027');
    assert.equal(formatDate(new Date(2026, 8, 9)), '9 Sep 2026');
  });

  it('derives Top Yielding Assets strictly from collections with rate-weighted proration', () => {
    const assets = [
      {
        id: 'a1',
        name: 'Sony FX3',
        sku: 'CAM-01',
        image_url: null,
        status: 'Rented',
        daily_rate: 3000,
        replacement_value: 350000,
      },
      {
        id: 'a2',
        name: 'RS4 Gimbal',
        sku: 'GMB-01',
        image_url: null,
        status: 'Available',
        daily_rate: 1000,
        replacement_value: 50000,
      },
    ];
    const bookingAssets = [
      { booking_id: 'b1', asset_id: 'a1' },
      { booking_id: 'b1', asset_id: 'a2' },
    ];
    const payments = [
      { booking_id: 'b1', amount: 2000, kind: 'advance', direction: 1 },
      { booking_id: 'b1', amount: 2000, kind: 'deposit_applied', direction: 1 },
      { booking_id: 'b1', amount: 1000, kind: 'balance', direction: 1 },
      { booking_id: 'b1', amount: 1000, kind: 'balance', direction: -1 }, // reversal reduces yield
      // Excluded non-revenue rows
      { booking_id: 'b1', amount: 5000, kind: 'deposit_hold', direction: 1 },
      { booking_id: 'b1', amount: 9000, kind: 'rent_charge', direction: 1 },
      { booking_id: 'b1', amount: 1000, kind: 'late_fee', direction: 1 },
    ];

    // Total net collected = 2000 + 2000 + 1000 - 1000 = 4000
    // Prorated 3000:1000 => Sony FX3 = ₹3,000, RS4 Gimbal = ₹1,000
    const top = computeTopYieldingAssets({
      assets,
      payments,
      bookingAssets,
      currencySymbol: '₹',
    });

    assert.equal(top[0].name, 'Sony FX3');
    assert.equal(top[0].earnings, '₹3,000');
    assert.equal(top[0].insurance, 'Verified (₹3,50,000)');
    assert.equal(top[1].name, 'RS4 Gimbal');
    assert.equal(top[1].earnings, '₹1,000');
    assert.equal(top[1].insurance, 'Verified (₹50,000)');
  });
});

describe('GST backend validation utils', () => {
  it('validates canonical Indian states by name or 2-digit code and rejects arbitrary strings', () => {
    assert.equal(validateCanonicalIndianState('Kerala', 'businessState'), 'Kerala');
    assert.equal(validateCanonicalIndianState('  kerala  ', 'businessState'), 'Kerala');
    assert.equal(validateCanonicalIndianState('32', 'place_of_supply'), 'Kerala');
    assert.equal(validateCanonicalIndianState('29', 'place_of_supply'), 'Karnataka');
    assert.equal(validateCanonicalIndianState('', 'businessState'), null);
    assert.equal(validateCanonicalIndianState('   ', 'businessState'), null);
    assert.equal(validateCanonicalIndianState(null, 'businessState'), null);
    assert.throws(() => validateCanonicalIndianState('Narnia', 'businessState'), /not a recognized Indian state/i);
    assert.throws(() => validateCanonicalIndianState('99', 'place_of_supply'), /not a recognized Indian state/i);
    assert.throws(() => validateCanonicalIndianState('KL', 'place_of_supply'), /not a recognized Indian state/i);
  });

  it('validates SAC code as digits only and stores blank as null', () => {
    assert.equal(validateSacCode('  9973  '), '9973');
    assert.equal(validateSacCode(''), null);
    assert.equal(validateSacCode('   '), null);
    assert.equal(validateSacCode(null), null);
    assert.throws(() => validateSacCode('99ABC'), /digits only/i);
    assert.throws(() => validateSacCode('99-73'), /digits only/i);
    assert.throws(() => validateSacCode('12345678901'), /digits only/i);
  });

  it('rejects GSTIN prefixes that are not real Indian state codes', () => {
    assert.deepEqual(resolveGstState(null, '32AAAAA0000A1Z5'), { code: '32', name: 'Kerala' });
    assert.equal(resolveGstState(null, '00AAAAA0000A1Z5'), null);
    assert.equal(resolveGstState(null, '99AAAAA0000A1Z5'), null);
    assert.equal(resolveGstState(null, '25AAAAA0000A1Z5'), null);
    assert.equal(resolveGstState(null, '28AAAAA0000A1Z5'), null);

    // Server-side taxId validation rejects invalid 15-char GSTIN state prefixes, uppercases valid ones,
    // keeps blank as null, and leaves non-GSTIN tax IDs untouched.
    assert.equal(validateTaxId('32aaaaa0000a1z5'), '32AAAAA0000A1Z5');
    assert.equal(validateTaxId(''), null);
    assert.equal(validateTaxId('   '), null);
    assert.equal(validateTaxId('VAT-998877'), 'VAT-998877');
    assert.throws(() => validateTaxId('99AAAAA0000A1Z5'), /not a recognized Indian GST state code/i);
    assert.throws(() => validateTaxId('00AAAAA0000A1Z5'), /not a recognized Indian GST state code/i);
    assert.throws(() => validateTaxId('28AAAAA0000A1Z5'), /not a recognized Indian GST state code/i);
  });

  it('resolves immutable tax_type snapshot accurately and never guesses when state is missing', () => {
    assert.equal(
      resolveTaxType({ taxAmount: 450, taxName: 'GST', shopState: 'Kerala', placeOfSupply: 'Kerala' }),
      'cgst_sgst',
    );
    assert.equal(
      resolveTaxType({ taxAmount: 450, taxName: 'GST', shopState: 'Kerala', placeOfSupply: 'Karnataka' }),
      'igst',
    );
    assert.equal(
      resolveTaxType({ taxAmount: 450, taxName: 'GST', shopState: 'Kerala', placeOfSupply: null }),
      'single',
    );
    assert.equal(
      resolveTaxType({ taxAmount: 450, taxName: 'GST', shopState: null, placeOfSupply: 'Karnataka' }),
      'single',
    );
    assert.equal(
      resolveTaxType({ taxAmount: 450, taxName: 'VAT', shopState: 'Kerala', placeOfSupply: 'Kerala' }),
      'single',
    );
    assert.equal(
      resolveTaxType({ taxAmount: 0, taxName: 'GST', shopState: 'Kerala', placeOfSupply: 'Kerala' }),
      'none',
    );
  });
});

describe('private KYC ID document validation', () => {
  const tenantId = 'aafc04c7-ac16-4679-a1e9-4acb168c8163';

  it('rejects external URLs, traversal paths, cross-tenant paths, and invalid file extensions', () => {
    assert.throws(() => validatePrivateDocumentPath('https://example.com/id.jpg', tenantId), /not external URLs/i);
    assert.throws(() => validatePrivateDocumentPath('http://example.com/id.pdf', tenantId), /not external URLs/i);
    assert.throws(() => validatePrivateDocumentPath('data:image/png;base64,abc', tenantId), /not external URLs/i);
    assert.throws(() => validatePrivateDocumentPath('javascript:alert(1)', tenantId), /not external URLs/i);
    assert.throws(() => validatePrivateDocumentPath('other-tenant/1700000000-id.jpg', tenantId), /does not belong/i);
    assert.throws(() => validatePrivateDocumentPath(`${tenantId}/../other/id.jpg`, tenantId), /does not belong/i);
    assert.throws(() => validatePrivateDocumentPath(`${tenantId}/1700000000-id.jpg?x=1`, tenantId), /does not belong/i);
    assert.throws(() => validatePrivateDocumentPath(`${tenantId}/1700000000-malware.exe`, tenantId), /Only JPEG, PNG, WebP/i);
    assert.throws(() => validatePrivateDocumentPath('   ', tenantId), /upload an ID document/i);
  });

  it('accepts valid tenant-scoped JPEG, PNG, WebP, and PDF storage paths', () => {
    assert.equal(
      validatePrivateDocumentPath(`${tenantId}/1735000000-aadhaar.pdf`, tenantId),
      `${tenantId}/1735000000-aadhaar.pdf`,
    );
    assert.equal(
      validatePrivateDocumentPath(`${tenantId}/1735000000-license.JPG`, tenantId),
      `${tenantId}/1735000000-license.JPG`,
    );
    assert.equal(
      validatePrivateDocumentPath(`${tenantId}/1735000000-front.webp`, tenantId),
      `${tenantId}/1735000000-front.webp`,
    );
  });
});
