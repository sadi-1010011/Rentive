import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Request, Response } from 'express';

// Ensure supabase module can be imported in offline tests without hitting network
process.env.SUPABASE_URL ||= 'http://127.0.0.1:54321';
process.env.SUPABASE_ANON_KEY ||= 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';

import {
  calculateBillableDuration,
  formatShopDateTime,
  formatShopRange,
  getShopDayBoundsUtc,
  parseShopLocalToUtcIso,
  parseStrictTimestampWithOffset,
  resolveShopTimezone,
  validateIanaTimezoneInput,
} from '../utils/bookingTime';
import { HttpError } from '../utils/httpError';
import { parseStrictBookingRange } from '../utils/validation';
import {
  hasDatetimeOverlap,
  validateBookingAssetsAvailability,
} from '../services/booking.service';
import { calculateLateFee } from '../services/lateFee.service';
import { buildDemoSeedPlan } from '../services/demo.service';
import { buildWorkspaceExportBundle, serializeWorkspaceExportToCsv } from '../services/export.service';
import type { TypedSupabaseClient } from '../services/supabase';
import {
  createBookingHandler,
  createReturnBookingHandler,
} from '../controllers/booking.controller';

function invokeHandler(
  handler: (req: Request, res: Response, next: (err?: unknown) => void) => void,
  req: Record<string, unknown>,
): Promise<{ status: number; body: unknown; error: unknown }> {
  return new Promise((resolve) => {
    let status = 200;
    let settled = false;
    const finish = (payload: { status: number; body: unknown; error: unknown }) => {
      if (settled) return;
      settled = true;
      resolve(payload);
    };
    const res = {
      status(code: number) {
        status = code;
        return this;
      },
      json(body: unknown) {
        finish({ status, body, error: null });
        return this;
      },
    } as unknown as Response;
    const next = (err?: unknown) => {
      finish({ status, body: null, error: err ?? null });
    };
    Promise.resolve(handler(req as unknown as Request, res, next)).catch((err) => {
      finish({ status, body: null, error: err });
    });
  });
}

function makeChain(result: { data: unknown; error: unknown }) {
  const chain: Record<string, unknown> = {};
  for (const method of ['select', 'eq', 'neq', 'in', 'not', 'order', 'limit', 'update', 'insert']) {
    chain[method] = () => chain;
  }
  chain.maybeSingle = () => Promise.resolve(result);
  chain.single = () => Promise.resolve(result);
  chain.then = (onFulfilled: (v: unknown) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected);
  return chain;
}

describe('bookingTime utilities & acceptance tests', () => {
  it('computes billable days using integer-minute math with 60m grace', () => {
    // Same-day 10:00 AM -> 6:00 PM = 8 hours, billed 1 day
    const d1 = calculateBillableDuration('2027-01-05T04:30:00.000Z', '2027-01-05T12:30:00.000Z');
    assert.equal(d1.durationMinutes, 480);
    assert.equal(d1.billableDays, 1);
    assert.equal(d1.graceApplied, false);
    assert.equal(d1.label, '8 hours · billed as 1 day');

    // 10:00 AM Day 1 -> 11:00 AM Day 2 = 25 hours, billed 1 day with grace
    const d2 = calculateBillableDuration('2027-01-05T04:30:00.000Z', '2027-01-06T05:30:00.000Z');
    assert.equal(d2.durationMinutes, 1500);
    assert.equal(d2.billableDays, 1);
    assert.equal(d2.graceApplied, true);
    assert.equal(d2.label, '25 hours · billed as 1 day with grace');

    // 10:00 AM Day 1 -> 11:01 AM Day 2 = 25h 1m, billed 2 days
    const d3 = calculateBillableDuration('2027-01-05T04:30:00.000Z', '2027-01-06T05:31:00.000Z');
    assert.equal(d3.durationMinutes, 1501);
    assert.equal(d3.billableDays, 2);
    assert.equal(d3.graceApplied, false);
    assert.equal(d3.label, '25 hours 1 min · billed as 2 days');

    // 26 hours -> billed as 2 days
    const d4 = calculateBillableDuration('2027-01-05T04:30:00.000Z', '2027-01-06T06:30:00.000Z');
    assert.equal(d4.billableDays, 2);
    assert.equal(d4.label, '26 hours · billed as 2 days');
  });

  it('checks exact datetime overlap and allows back-to-back bookings with 0 buffer', () => {
    const existingStart = new Date('2027-01-05T04:30:00.000Z'); // 10:00 AM IST
    const existingEnd = new Date('2027-01-05T12:30:00.000Z'); // 6:00 PM IST

    // 5:00 PM - 7:00 PM IST overlaps
    assert.equal(
      hasDatetimeOverlap(
        existingStart,
        existingEnd,
        new Date('2027-01-05T11:30:00.000Z'),
        new Date('2027-01-05T13:30:00.000Z'),
        0,
      ),
      true,
    );

    // 6:00 PM - 10:00 PM IST is back-to-back: ALLOWED with 0 buffer
    assert.equal(
      hasDatetimeOverlap(
        existingStart,
        existingEnd,
        new Date('2027-01-05T12:30:00.000Z'),
        new Date('2027-01-05T16:30:00.000Z'),
        0,
      ),
      false,
    );

    // With 30-min turnaround buffer, back-to-back is BLOCKED
    assert.equal(
      hasDatetimeOverlap(
        existingStart,
        existingEnd,
        new Date('2027-01-05T12:30:00.000Z'),
        new Date('2027-01-05T16:30:00.000Z'),
        30,
      ),
      true,
    );
  });

  it('normalizes IST -> Asia/Kolkata and rejects ambiguous abbreviations', () => {
    assert.equal(validateIanaTimezoneInput('IST'), 'Asia/Kolkata');
    assert.equal(validateIanaTimezoneInput('Asia/Kolkata'), 'Asia/Kolkata');
    assert.equal(validateIanaTimezoneInput('America/New_York'), 'America/New_York');

    for (const bad of ['PST', 'EST', 'GMT', 'GST', 'SGT', 'Invalid/Zone', '']) {
      assert.throws(() => validateIanaTimezoneInput(bad));
    }

    const pstResolved = resolveShopTimezone('PST');
    assert.equal(pstResolved.timezone, 'Asia/Kolkata');
    assert.equal(pstResolved.isFallback, true);
    assert.equal(pstResolved.isAmbiguous, true);
    assert.equal(pstResolved.requiresConfirmation, true);

    const istResolved = resolveShopTimezone('IST');
    assert.equal(istResolved.timezone, 'Asia/Kolkata');
    assert.equal(istResolved.isFallback, false);
    assert.equal(istResolved.requiresConfirmation, false);
  });

  it('parses shop-local datetimes strictly and rejects DST gaps/ambiguities & invalid dates', () => {
    // 5 Jan 2027 10:30 AM IST -> 05:00:00Z
    assert.equal(
      parseShopLocalToUtcIso('2027-01-05', '10:30', 'Asia/Kolkata'),
      '2027-01-05T05:00:00.000Z',
    );
    // Reject impossible calendar date
    assert.throws(() => parseShopLocalToUtcIso('2027-02-30', '10:00', 'Asia/Kolkata'));
    // Reject DST spring-forward nonexistent time in America/New_York (2027-03-14 02:30)
    assert.throws(() => parseShopLocalToUtcIso('2027-03-14', '02:30', 'America/New_York'));
    // Reject DST fall-back ambiguous time in America/New_York (2027-11-07 01:30)
    assert.throws(() => parseShopLocalToUtcIso('2027-11-07', '01:30', 'America/New_York'));
  });

  it('rejects return <= pickup and missing timezone offset in parseStrictBookingRange', () => {
    assert.throws(() =>
      parseStrictBookingRange('2027-01-05T10:00:00.000Z', '2027-01-05T10:00:00.000Z'),
    );
    assert.throws(() =>
      parseStrictBookingRange('2027-01-05T12:00:00.000Z', '2027-01-05T10:00:00.000Z'),
    );
    assert.throws(() =>
      parseStrictBookingRange('2027-01-05T10:00:00', '2027-01-05T12:00:00'),
    );
    assert.throws(() => parseStrictTimestampWithOffset('not-a-date', 'pickup_at'));
  });

  it('formats Asia/Kolkata timestamps identically labelled IST regardless of runtime TZ', () => {
    const p = '2027-01-05T05:00:00.000Z'; // 5 Jan 2027, 10:30 AM IST
    const r = '2027-01-06T12:30:00.000Z'; // 6 Jan 2027, 6:00 PM IST
    assert.equal(formatShopDateTime(p, 'Asia/Kolkata'), '5 Jan 2027, 10:30 AM IST');
    assert.equal(
      formatShopRange(p, r, 'Asia/Kolkata'),
      '5 Jan 2027, 10:30 AM → 6 Jan 2027, 6:00 PM IST',
    );
    // Shop day bounds for 2027-01-05 IST -> 2027-01-04T18:30:00.000Z .. 2027-01-05T18:29:59.999Z
    const bounds = getShopDayBoundsUtc('2027-01-05', 'Asia/Kolkata');
    assert.equal(bounds.startUtc.toISOString(), '2027-01-04T18:30:00.000Z');
    assert.equal(bounds.endUtc.toISOString(), '2027-01-05T18:29:59.999Z');
  });

  it('calculates late fee from exact return_at timestamp (2h30m late -> 2 billable hrs)', () => {
    const scheduled = '2027-01-05T12:30:00.000Z'; // 6:00 PM IST
    const actual = '2027-01-05T15:00:00.000Z'; // 8:30 PM IST (2h30m late)
    const calc = calculateLateFee({
      scheduledEndDate: scheduled,
      actualReturnAt: actual,
      dailyRateSum: 2500,
    });
    assert.equal(calc.isLate, true);
    assert.equal(calc.rawOverdueMinutes, 150);
    assert.equal(calc.billableOverdueMinutes, 90);
    assert.equal(calc.billableOverdueHours, 2);
    assert.equal(calc.calculatedFee, Math.round((2500 / 24) * 2)); // 208

    // Exact 60m grace is NOT late
    const grace = calculateLateFee({
      scheduledEndDate: scheduled,
      actualReturnAt: '2027-01-05T13:30:00.000Z',
      dailyRateSum: 2500,
    });
    assert.equal(grace.isLate, false);
    assert.equal(grace.calculatedFee, 0);
  });

  it('seeds demo bookings in explicit Asia/Kolkata with exact money totals preserved', () => {
    const plan = buildDemoSeedPlan('1d81bae4-0000-4000-8000-000000000000', new Date('2026-12-29T00:00:00.000Z'));
    assert.equal(plan.profile.timezone, 'Asia/Kolkata');
    assert.equal(plan.liveBooking.booking_timezone, 'Asia/Kolkata');
    assert.equal(plan.liveBooking.total_amount, 17700);
    assert.equal(plan.settledBooking.total_amount, 10030);
    assert.equal(formatShopDateTime(plan.liveBooking.pickup_at, 'Asia/Kolkata').endsWith('10:00 AM IST'), true);
    assert.equal(formatShopDateTime(plan.liveBooking.return_at, 'Asia/Kolkata').endsWith('6:00 PM IST'), true);
  });

  it('includes pickup_at, return_at, booking_timezone, pickup_local, return_local in CSV export', () => {
    const bundle = buildWorkspaceExportBundle({
      tenantId: '11111111-1111-4111-8111-111111111111',
      assets: [],
      customers: [],
      bookings: [
        {
          id: '22222222-2222-4222-8222-222222222222',
          customer_id: '33333333-3333-4333-8333-333333333333',
          start_date: '2027-01-05T05:00:00.000Z',
          end_date: '2027-01-06T12:30:00.000Z',
          pickup_at: '2027-01-05T05:00:00.000Z',
          return_at: '2027-01-06T12:30:00.000Z',
          booking_timezone: 'Asia/Kolkata',
          is_legacy_migrated: false,
          pricing_days_snapshot: 2,
          status: 'Ready for Pickup',
        },
      ],
      payments: [],
    });
    const csv = serializeWorkspaceExportToCsv(bundle);
    assert.equal(csv.includes('pickup_at,return_at,booking_timezone,pickup_local,return_local'), true);
    assert.equal(csv.includes('5 Jan 2027, 10:30 AM IST'), true);
    assert.equal(csv.includes('6 Jan 2027, 6:00 PM IST'), true);
  });

  it('server validateBookingAssetsAvailability returns 409 naming asset, customer, ref, and exact IST range; allows back-to-back', async () => {
    const existingStart = '2027-01-05T04:30:00.000Z'; // 10:00 AM IST
    const existingEnd = '2027-01-05T12:30:00.000Z'; // 6:00 PM IST
    const tenantId = '11111111-1111-4111-8111-111111111111';
    const assetId = '22222222-2222-4222-8222-222222222222';
    const bookingId = 'b1111111-1111-4111-8111-111111111111';

    const fakeSupabase = {
      from(table: string) {
        if (table === 'assets') {
          return makeChain({
            data: [{ id: assetId, name: 'Sony FX3', status: 'Available' }],
            error: null,
          });
        }
        if (table === 'booking_assets') {
          return makeChain({
            data: [
              {
                asset_id: assetId,
                bookings: {
                  id: bookingId,
                  start_date: existingStart,
                  end_date: existingEnd,
                  pickup_at: existingStart,
                  return_at: existingEnd,
                  booking_timezone: 'Asia/Kolkata',
                  status: 'Active',
                  tenant_id: tenantId,
                  customers: { name: 'Asha Rao' },
                },
              },
            ],
            error: null,
          });
        }
        if (table === 'maintenance_logs') {
          return makeChain({ data: [], error: null });
        }
        return makeChain({ data: [], error: null });
      },
    } as unknown as TypedSupabaseClient;

    // Overlap: 5:00 PM -> 7:00 PM IST
    await assert.rejects(
      () =>
        validateBookingAssetsAvailability(
          fakeSupabase,
          tenantId,
          [assetId],
          new Date('2027-01-05T11:30:00.000Z'),
          new Date('2027-01-05T13:30:00.000Z'),
          'Ready for Pickup',
          undefined,
          'Asia/Kolkata',
        ),
      (err: unknown) => {
        assert.ok(err instanceof HttpError);
        assert.equal(err.statusCode, 409);
        assert.match(err.message, /Sony FX3/);
        assert.match(err.message, /Asha Rao/);
        assert.match(err.message, /#B1111111/);
        assert.match(err.message, /5 Jan 2027, 10:00 AM → 5 Jan 2027, 6:00 PM IST/);
        return true;
      },
    );

    // Back-to-back: 6:00 PM -> 10:00 PM IST must succeed
    await validateBookingAssetsAvailability(
      fakeSupabase,
      tenantId,
      [assetId],
      new Date('2027-01-05T12:30:00.000Z'),
      new Date('2027-01-05T16:30:00.000Z'),
      'Ready for Pickup',
      undefined,
      'Asia/Kolkata',
    );
  });

  it('createBooking rejects return_at <= pickup_at and overlapping bookings when client validation is bypassed', async () => {
    const tenantId = '11111111-1111-4111-8111-111111111111';
    const customerId = '33333333-3333-4333-8333-333333333333';
    const assetId = '22222222-2222-4222-8222-222222222222';
    const existingBookingId = 'b1111111-1111-4111-8111-111111111111';

    const fakeSupabase = {
      from(table: string) {
        if (table === 'customers') {
          return makeChain({ data: { id: customerId }, error: null });
        }
        if (table === 'profiles') {
          return makeChain({
            data: {
              business_name: 'LensCraft',
              business_address: 'Kochi',
              business_state: 'Kerala',
              tax_id: null,
              timezone: 'Asia/Kolkata',
            },
            error: null,
          });
        }
        if (table === 'assets') {
          return makeChain({
            data: [{ id: assetId, name: 'Sony FX3', status: 'Available', daily_rate: 2500 }],
            error: null,
          });
        }
        if (table === 'booking_assets') {
          return makeChain({
            data: [
              {
                asset_id: assetId,
                bookings: {
                  id: existingBookingId,
                  start_date: '2027-01-05T04:30:00.000Z',
                  end_date: '2027-01-05T12:30:00.000Z',
                  pickup_at: '2027-01-05T04:30:00.000Z',
                  return_at: '2027-01-05T12:30:00.000Z',
                  booking_timezone: 'Asia/Kolkata',
                  status: 'Active',
                  tenant_id: tenantId,
                  customers: { name: 'Asha Rao' },
                },
              },
            ],
            error: null,
          });
        }
        return makeChain({ data: [], error: null });
      },
    } as unknown as TypedSupabaseClient;

    const handler = createBookingHandler({ getSupabase: () => fakeSupabase });

    // return_at === pickup_at -> 400
    const eqRes = await invokeHandler(handler, {
      user: { id: tenantId },
      body: {
        customer_id: customerId,
        asset_ids: [assetId],
        pickup_at: '2027-01-05T04:30:00.000Z',
        return_at: '2027-01-05T04:30:00.000Z',
        booking_timezone: 'Asia/Kolkata',
      },
    });
    assert.ok(eqRes.error instanceof HttpError);
    assert.equal(eqRes.error.statusCode, 400);

    // return_at < pickup_at -> 400
    const invRes = await invokeHandler(handler, {
      user: { id: tenantId },
      body: {
        customer_id: customerId,
        asset_ids: [assetId],
        pickup_at: '2027-01-05T12:30:00.000Z',
        return_at: '2027-01-05T04:30:00.000Z',
        booking_timezone: 'Asia/Kolkata',
      },
    });
    assert.ok(invRes.error instanceof HttpError);
    assert.equal(invRes.error.statusCode, 400);

    // overlapping booking -> 409 naming asset, customer, ref, IST range
    const conflictRes = await invokeHandler(handler, {
      user: { id: tenantId },
      body: {
        customer_id: customerId,
        asset_ids: [assetId],
        pickup_at: '2027-01-05T11:30:00.000Z', // 5:00 PM IST
        return_at: '2027-01-05T13:30:00.000Z', // 7:00 PM IST
        booking_timezone: 'Asia/Kolkata',
      },
    });
    assert.ok(conflictRes.error instanceof HttpError);
    assert.equal(conflictRes.error.statusCode, 409);
    assert.match(conflictRes.error.message, /Sony FX3/);
    assert.match(conflictRes.error.message, /Asha Rao/);
    assert.match(conflictRes.error.message, /#B1111111/);
    assert.match(conflictRes.error.message, /5 Jan 2027, 10:00 AM → 5 Jan 2027, 6:00 PM IST/);
  });

  it('returnBooking charges rounded hourly late fee and waiver creates NO ₹0 ledger row', async () => {
    const tenantId = '11111111-1111-4111-8111-111111111111';
    const bookingId = '44444444-4444-4444-8444-444444444444';
    const assetId = '22222222-2222-4222-8222-222222222222';
    const scheduledReturn = '2027-01-05T12:30:00.000Z'; // 6:00 PM IST
    const actualReturn = '2027-01-05T15:00:00.000Z'; // 8:30 PM IST (2h30m late -> 2h billable)

    let capturedRpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const fakeSupabase = {
      from(table: string) {
        if (table === 'bookings') {
          return makeChain({
            data: {
              id: bookingId,
              status: 'Active',
              start_date: '2027-01-05T04:30:00.000Z',
              end_date: scheduledReturn,
              pickup_at: '2027-01-05T04:30:00.000Z',
              return_at: scheduledReturn,
              booking_timezone: 'Asia/Kolkata',
              notes: 'Original note',
              actual_handover_at: '2027-01-05T04:30:00.000Z',
            },
            error: null,
          });
        }
        if (table === 'booking_assets') {
          return makeChain({
            data: [
              {
                asset_id: assetId,
                assets: {
                  id: assetId,
                  name: 'Sony FX3',
                  status: 'Rented',
                  tenant_id: tenantId,
                  daily_rate: 2500,
                },
              },
            ],
            error: null,
          });
        }
        if (table === 'payments') {
          return makeChain({ data: [], error: null });
        }
        return makeChain({ data: [], error: null });
      },
      rpc(fn: string, args: Record<string, unknown>) {
        capturedRpcCalls.push({ fn, args });
        return Promise.resolve({
          data: { id: bookingId, status: 'Completed', actual_return_at: actualReturn },
          error: null,
        });
      },
    } as unknown as TypedSupabaseClient;

    const handler = createReturnBookingHandler({ getSupabase: () => fakeSupabase });

    // 1) Charge late fee (2h30m late, 60m grace -> 2h billable -> round(2500/24*2) = 208)
    capturedRpcCalls = [];
    const chargedRes = await invokeHandler(handler, {
      user: { id: tenantId },
      params: { id: bookingId },
      body: { actual_return_at: actualReturn },
    });
    assert.equal(chargedRes.error, null);
    assert.equal(chargedRes.status, 200);
    const chargedBody = chargedRes.body as Record<string, unknown>;
    assert.equal(chargedBody.billableOverdueHours, 2);
    assert.equal(chargedBody.calculatedLateFee, 208);
    assert.equal(chargedBody.lateFeeApplied, 208);
    assert.equal(chargedBody.lateFeeWaived, false);
    const chargedEntries = capturedRpcCalls[0].args.p_ledger_entries as Array<Record<string, unknown>>;
    assert.equal(chargedEntries.length, 1);
    assert.equal(chargedEntries[0].kind, 'late_fee');
    assert.equal(chargedEntries[0].amount, 208);

    // 2) Waive late fee -> creates NO ₹0 ledger row, records audit note
    capturedRpcCalls = [];
    const waivedRes = await invokeHandler(handler, {
      user: { id: tenantId },
      params: { id: bookingId },
      body: {
        actual_return_at: actualReturn,
        late_fee_waived: true,
        waive_reason: 'Loyal customer',
      },
    });
    assert.equal(waivedRes.error, null);
    assert.equal(waivedRes.status, 200);
    const waivedBody = waivedRes.body as Record<string, unknown>;
    assert.equal(waivedBody.billableOverdueHours, 2);
    assert.equal(waivedBody.calculatedLateFee, 208);
    assert.equal(waivedBody.lateFeeApplied, 0);
    assert.equal(waivedBody.lateFeeWaived, true);
    const waivedEntries = capturedRpcCalls[0].args.p_ledger_entries as Array<Record<string, unknown>>;
    assert.equal(waivedEntries.length, 0);
    const waivedUpdates = capturedRpcCalls[0].args.p_updates as Record<string, unknown>;
    assert.match(String(waivedUpdates.notes), /Late fee waived \(calculated ₹208\): Loyal customer/);
  });
});
