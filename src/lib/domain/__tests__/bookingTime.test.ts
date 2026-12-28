import { describe, expect, it } from 'vitest';
import {
  applyDurationPreset,
  buildTodayAgendaItems,
  calculateBillableDuration,
  calculateLateFee,
  formatShopDateTime,
  formatShopRange,
  getConflictingAssetIds,
  getDefaultPickupReturn,
  isBookingOverdueReturn,
  parseShopLocalToUtcIso,
  resolveShopTimezone,
} from '@/lib/domain';
import type { Booking } from '@/types';

const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'b1111111-1111-4111-8111-111111111111',
  customerName: 'Asha Rao',
  customerEmail: 'asha@example.com',
  customerTier: 'Standard',
  assetName: 'Sony FX3',
  assetId: 'asset-1',
  startDate: '5 Jan 2027',
  endDate: '6 Jan 2027',
  rawStartDate: '2027-01-05T05:00:00.000Z',
  rawEndDate: '2027-01-06T12:30:00.000Z',
  pickupAt: '2027-01-05T05:00:00.000Z',
  returnAt: '2027-01-06T12:30:00.000Z',
  bookingTimezone: 'Asia/Kolkata',
  status: 'Active',
  details: '',
  total: 3500,
  deliveryType: 'Pickup',
  insuranceType: 'None',
  rentedAssets: [{ id: 'asset-1', name: 'Sony FX3', rate: 2500 }],
  ...overrides,
});

describe('Gate D pickup/return time acceptance tests', () => {
  it('same-day 10:00 AM -> 6:00 PM = 8 hours, billed 1 day', () => {
    const p = parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata');
    const r = parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata');
    const calc = calculateBillableDuration(p, r);
    expect(calc.durationHours).toBe(8);
    expect(calc.billableDays).toBe(1);
    expect(calc.graceApplied).toBe(false);
    expect(calc.label).toBe('8 hours · billed as 1 day');
  });

  it('10:00 AM Day 1 -> 11:00 AM Day 2 = 25 hours, billed 1 day with grace', () => {
    const p = parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata');
    const r = parseShopLocalToUtcIso('2027-01-06', '11:00', 'Asia/Kolkata');
    const calc = calculateBillableDuration(p, r);
    expect(calc.durationHours).toBe(25);
    expect(calc.billableDays).toBe(1);
    expect(calc.graceApplied).toBe(true);
    expect(calc.label).toBe('25 hours · billed as 1 day with grace');
  });

  it('10:00 AM Day 1 -> 11:01 AM Day 2 = billed 2 days', () => {
    const p = parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata');
    const r = parseShopLocalToUtcIso('2027-01-06', '11:01', 'Asia/Kolkata');
    const calc = calculateBillableDuration(p, r);
    expect(calc.durationMinutes).toBe(1501);
    expect(calc.billableDays).toBe(2);
    expect(calc.graceApplied).toBe(false);
    expect(calc.label).toBe('25 hours 1 min · billed as 2 days');
  });

  it('blocks overlapping 5:00-7:00 PM booking, allows back-to-back 6:00 PM onwards', () => {
    const existing = [
      makeBooking({
        pickupAt: parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata'),
        returnAt: parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
      }),
    ];

    const overlap = getConflictingAssetIds(
      existing,
      parseShopLocalToUtcIso('2027-01-05', '17:00', 'Asia/Kolkata'),
      parseShopLocalToUtcIso('2027-01-05', '19:00', 'Asia/Kolkata'),
    );
    expect(overlap.has('asset-1')).toBe(true);

    const backToBack = getConflictingAssetIds(
      existing,
      parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
      parseShopLocalToUtcIso('2027-01-05', '22:00', 'Asia/Kolkata'),
    );
    expect(backToBack.has('asset-1')).toBe(false);
  });

  it('displays Asia/Kolkata shop time labelled IST regardless of browser timezone', () => {
    const p = '2027-01-05T05:00:00.000Z';
    const r = '2027-01-06T12:30:00.000Z';
    expect(formatShopDateTime(p, 'Asia/Kolkata')).toBe('5 Jan 2027, 10:30 AM IST');
    expect(formatShopRange(p, r, 'Asia/Kolkata')).toBe(
      '5 Jan 2027, 10:30 AM → 6 Jan 2027, 6:00 PM IST',
    );
  });

  it('computes sensible default shop pickup hour and rolls past 20:00 to 10:00 AM next day', () => {
    // 2027-01-05 14:15 IST -> next hour 15:00 IST, return 2027-01-06 15:00 IST
    const midDay = getDefaultPickupReturn(new Date('2027-01-05T08:45:00.000Z'), 'Asia/Kolkata');
    expect(midDay.pickupDate).toBe('2027-01-05');
    expect(midDay.pickupTime).toBe('15:00');
    expect(midDay.returnDate).toBe('2027-01-06');
    expect(midDay.returnTime).toBe('15:00');

    // 2027-01-05 20:10 IST -> rolls to 2027-01-06 10:00 IST
    const afterClose = getDefaultPickupReturn(new Date('2027-01-05T14:40:00.000Z'), 'Asia/Kolkata');
    expect(afterClose.pickupDate).toBe('2027-01-06');
    expect(afterClose.pickupTime).toBe('10:00');

    // Preset +4h from 10:00 AM -> 2:00 PM same day
    const preset4h = applyDurationPreset('2027-01-05T04:30:00.000Z', '4h', 'Asia/Kolkata');
    expect(preset4h.returnDate).toBe('2027-01-05');
    expect(preset4h.returnTime).toBe('14:00');
  });

  it('does not silently map ambiguous legacy timezone abbreviations', () => {
    const pst = resolveShopTimezone('PST');
    expect(pst.requiresConfirmation).toBe(true);
    expect(pst.isAmbiguous).toBe(true);
    expect(pst.timezone).toBe('Asia/Kolkata');
  });

  it('shows same-day bookings as both pickup AND return on Today Agenda', () => {
    const sameDay = makeBooking({
      id: 'same-day-1',
      status: 'Active',
      pickupAt: parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata'),
      returnAt: parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
      rawStartDate: parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata'),
      rawEndDate: parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
    });
    const ref = new Date(parseShopLocalToUtcIso('2027-01-05', '12:00', 'Asia/Kolkata'));
    const items = buildTodayAgendaItems([sameDay], new Set(), ref, 'Asia/Kolkata');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ actionType: 'start', time: '10:00 AM' });
    expect(items[1]).toMatchObject({ actionType: 'end', time: '6:00 PM' });
  });

  it('computes overdue and late fee from exact return_at + 60m grace', () => {
    const returnIso = parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata');
    const booking = makeBooking({ returnAt: returnIso, rawEndDate: returnIso });

    // 18:55 IST -> within grace
    expect(
      isBookingOverdueReturn(
        booking,
        new Date(parseShopLocalToUtcIso('2027-01-05', '18:55', 'Asia/Kolkata')),
      ),
    ).toBe(false);
    // 19:01 IST -> overdue!
    expect(
      isBookingOverdueReturn(
        booking,
        new Date(parseShopLocalToUtcIso('2027-01-05', '19:01', 'Asia/Kolkata')),
      ),
    ).toBe(true);

    // 2h30m late (20:30 IST) -> 1h30m billable -> 2 hrs * 2500/24 = 208
    const late = calculateLateFee({
      scheduledEndDate: returnIso,
      actualReturnAt: parseShopLocalToUtcIso('2027-01-05', '20:30', 'Asia/Kolkata'),
      dailyRateSum: 2500,
    });
    expect(late.billableOverdueHours).toBe(2);
    expect(late.calculatedFee).toBe(208);
  });
});
