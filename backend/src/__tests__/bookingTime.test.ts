import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
import { parseStrictBookingRange } from '../utils/validation';
import { hasDatetimeOverlap } from '../services/booking.service';
import { calculateLateFee } from '../services/lateFee.service';
import { buildDemoSeedPlan } from '../services/demo.service';
import { buildWorkspaceExportBundle, serializeWorkspaceExportToCsv } from '../services/export.service';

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
});
