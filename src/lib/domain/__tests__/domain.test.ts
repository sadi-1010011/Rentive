import { describe, it, expect } from 'vitest';
import {
  buildAnalyticsCsv,
  buildCalendarAgendaItems,
  buildTodayAgendaItems,
  calculateBookingPricing,
  calculateDiscountAmount,
  calculateLateFee,
  computeDashboardFleetAvailability,
  getBookingAssetIssue,
  getConflictingAssetIds,
  isBookingOverdueReturn,
  reconcileEffectiveAssets,
} from '@/lib/domain';
import { DELIVERY_FEE, INSURANCE_RATES } from '@/constants';
import type { Asset, Booking } from '@/types';

const makeAsset = (overrides: Partial<Asset> = {}): Asset => ({
  id: 'asset-1',
  name: 'Sony A7IV',
  category: 'Cameras',
  sku: 'CAM-001',
  image: 'https://example.com/cam.jpg',
  rate: 1000,
  replacementValue: 20000,
  healthScore: 100,
  status: 'Available',
  utilization: 0,
  ...overrides,
});

const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'booking-1',
  customerName: 'Alex Rivera',
  customerEmail: 'alex@example.com',
  customerTier: 'Standard',
  assetName: 'Sony A7IV',
  assetId: 'asset-1',
  startDate: 'Dec 18, 2026',
  endDate: 'Dec 20, 2026',
  rawStartDate: '2026-12-18T12:00:00.000Z',
  rawEndDate: '2026-12-20T12:00:00.000Z',
  status: 'Ready for Pickup',
  details: '',
  total: 3000,
  deliveryType: 'Pickup',
  insuranceType: 'None',
  rentedAssets: [{ id: 'asset-1', name: 'Sony A7IV', rate: 1000 }],
  ...overrides,
});

describe('bookingPricing', () => {
  it('computes billable days (duration with 60m grace), subtotal, delivery, insurance, and discount', () => {
    const result = calculateBookingPricing({
      assets: [makeAsset({ rate: 500 }), makeAsset({ id: 'asset-2', rate: 300 })],
      startDate: '2026-12-18T04:30:00.000Z', // 18 Dec 10:00 AM IST
      endDate: '2026-12-20T12:30:00.000Z', // 20 Dec 6:00 PM IST = 56h -> 3 billable days
      deliveryType: 'Delivery',
      insuranceType: 'Premium',
      discountType: 'Percentage',
      discountValue: '10',
    });

    // 3 billable days (56h) * (500 + 300) = 2400
    expect(result.days).toBe(3);
    expect(result.subtotal).toBe(2400);
    expect(result.deliveryFee).toBe(DELIVERY_FEE);
    expect(result.insuranceFee).toBe(INSURANCE_RATES.Premium * 3 * 2);
    expect(result.discountAmount).toBe(240);
    expect(result.total).toBe(2400 + DELIVERY_FEE + INSURANCE_RATES.Premium * 6 - 240);
  });

  it('clamps discounts to subtotal and totals to 0', () => {
    expect(calculateDiscountAmount(500, 'Rupees', 1000)).toBe(500);
    const result = calculateBookingPricing({
      assets: [makeAsset({ rate: 100 })],
      startDate: '2026-12-18',
      endDate: '2026-12-18',
      deliveryType: 'Pickup',
      insuranceType: 'None',
      discountType: 'Rupees',
      discountValue: 500,
    });
    expect(result.total).toBe(0);
    expect(result.taxAmount).toBe(0);
  });

  it('applies configurable tax only when taxEnabled is true', () => {
    const off = calculateBookingPricing({
      assets: [makeAsset({ rate: 1000 })],
      startDate: '2026-12-18',
      endDate: '2026-12-18',
      deliveryType: 'Pickup',
      insuranceType: 'None',
      discountType: 'Rupees',
      discountValue: 0,
      taxEnabled: false,
      taxRate: 18,
    });
    expect(off.taxAmount).toBe(0);
    expect(off.total).toBe(1000);

    const on = calculateBookingPricing({
      assets: [makeAsset({ rate: 1000 })],
      startDate: '2026-12-18',
      endDate: '2026-12-18',
      deliveryType: 'Pickup',
      insuranceType: 'None',
      discountType: 'Rupees',
      discountValue: 0,
      taxEnabled: true,
      taxRate: 18,
    });
    expect(on.taxRate).toBe(18);
    expect(on.taxAmount).toBe(180);
    expect(on.total).toBe(1180);
  });
});

describe('bookingAvailability', () => {
  it('detects overlapping active/upcoming bookings and ignores Draft/Completed/Cancelled', () => {
    const bookings: Booking[] = [
      makeBooking({
        id: 'b1',
        status: 'Active',
        rawStartDate: '2026-12-18',
        rawEndDate: '2026-12-20',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 100 }],
      }),
      makeBooking({
        id: 'b2',
        status: 'Draft',
        assetId: 'a2',
        rawStartDate: '2026-12-18',
        rawEndDate: '2026-12-20',
        rentedAssets: [{ id: 'a2', name: 'A2', rate: 100 }],
      }),
      makeBooking({
        id: 'b3',
        status: 'Completed',
        assetId: 'a3',
        rawStartDate: '2026-12-18',
        rawEndDate: '2026-12-20',
        rentedAssets: [{ id: 'a3', name: 'A3', rate: 100 }],
      }),
      makeBooking({
        id: 'b4',
        status: 'Ready for Pickup',
        assetId: 'a4',
        rawStartDate: '2026-12-22',
        rawEndDate: '2026-12-25',
        rentedAssets: [{ id: 'a4', name: 'A4', rate: 100 }],
      }),
    ];

    const conflicts = getConflictingAssetIds(bookings, '2026-12-19', '2026-12-21');
    expect(conflicts.has('a1')).toBe(true);
    expect(conflicts.has('a2')).toBe(false);
    expect(conflicts.has('a3')).toBe(false);
    expect(conflicts.has('a4')).toBe(false);

    // Excluding b1 when editing draft
    const excluded = getConflictingAssetIds(bookings, '2026-12-19', '2026-12-21', 'b1');
    expect(excluded.has('a1')).toBe(false);
  });
});

describe('assetReconciliation', () => {
  it('marks assets with current active bookings as Rented while preserving Maintenance', () => {
    const refToday = new Date(2026, 11, 18, 12, 0, 0);
    const assets = [
      makeAsset({ id: 'a1', status: 'Available' }),
      makeAsset({ id: 'a2', status: 'Maintenance' }),
      makeAsset({ id: 'a3', status: 'Available' }),
    ];
    const bookings = [
      makeBooking({
        id: 'b1',
        status: 'Active',
        assetId: 'a1',
        rawStartDate: '2026-12-18',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 100 }],
      }),
      makeBooking({
        id: 'b2',
        status: 'Active',
        assetId: 'a2',
        rawStartDate: '2026-12-18',
        rentedAssets: [{ id: 'a2', name: 'A2', rate: 100 }],
      }),
      makeBooking({
        id: 'b3',
        status: 'Active',
        assetId: 'a3',
        rawStartDate: '2026-12-25', // future start
        rentedAssets: [{ id: 'a3', name: 'A3', rate: 100 }],
      }),
    ];

    const reconciled = reconcileEffectiveAssets(assets, bookings, refToday);
    expect(reconciled.find((a) => a.id === 'a1')?.status).toBe('Rented');
    expect(reconciled.find((a) => a.id === 'a2')?.status).toBe('Maintenance');
    expect(reconciled.find((a) => a.id === 'a3')?.status).toBe('Available');
  });

  it('marks assets Rented when a future-start booking was handed over early (actualHandoverAt set)', () => {
    const refToday = new Date(2026, 11, 18, 12, 0, 0);
    const assets = [makeAsset({ id: 'a1', status: 'Available' })];
    const bookings = [
      makeBooking({
        id: 'b-early',
        status: 'Active',
        assetId: 'a1',
        rawStartDate: '2026-12-25',
        actualHandoverAt: '2026-12-18T06:00:00.000Z',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 1000 }],
      }),
    ];

    const reconciled = reconcileEffectiveAssets(assets, bookings, refToday);
    expect(reconciled[0]?.status).toBe('Rented');
  });

  it('preserves Archived status even when an active booking references the asset', () => {
    const refToday = new Date(2026, 11, 18, 12, 0, 0);
    const assets = [makeAsset({ id: 'a1', status: 'Archived' })];
    const bookings = [
      makeBooking({
        id: 'b1',
        status: 'Active',
        assetId: 'a1',
        rawStartDate: '2026-12-18',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 100, status: 'Archived' }],
      }),
    ];

    const reconciled = reconcileEffectiveAssets(assets, bookings, refToday);
    expect(reconciled[0]?.status).toBe('Archived');
  });
});

describe('computeDashboardFleetAvailability', () => {
  it('counts Ready for Pickup bookings overlapping today as booked, excluding archived assets', () => {
    const refToday = new Date(2026, 11, 23, 10, 0, 0);
    const assets = [
      makeAsset({ id: 'a1', status: 'Available' }), // booked today (Ready for Pickup)
      makeAsset({ id: 'a2', status: 'Available' }), // active today
      makeAsset({ id: 'a3', status: 'Available' }), // free today (future booking only)
      makeAsset({ id: 'a4', status: 'Maintenance' }), // maintenance
      makeAsset({ id: 'a5', status: 'Archived' }), // excluded from fleet denominator
    ];
    const bookings = [
      makeBooking({
        id: 'b-today-pickup',
        status: 'Ready for Pickup',
        assetId: 'a1',
        rawStartDate: '2026-12-23',
        rawEndDate: '2026-12-24',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 1000 }],
      }),
      makeBooking({
        id: 'b-active',
        status: 'Active',
        assetId: 'a2',
        rawStartDate: '2026-12-22',
        rawEndDate: '2026-12-25',
        rentedAssets: [{ id: 'a2', name: 'A2', rate: 1000 }],
      }),
      makeBooking({
        id: 'b-future',
        status: 'Ready for Pickup',
        assetId: 'a3',
        rawStartDate: '2026-12-27',
        rawEndDate: '2026-12-28',
        rentedAssets: [{ id: 'a3', name: 'A3', rate: 1000 }],
      }),
    ];

    const stats = computeDashboardFleetAvailability(assets, bookings, refToday);
    expect(stats).toEqual({
      totalAssetsCount: 4,
      availableCount: 1,
      rentedCount: 1,
      reservedTodayCount: 1,
      bookedTodayCount: 2,
      maintenanceCount: 1,
      availablePct: 25,
      bookedPct: 50,
      maintenancePct: 25,
    });
  });

  it('does not mark asset booked today for Draft or Cancelled bookings', () => {
    const refToday = new Date(2026, 11, 23, 10, 0, 0);
    const assets = [makeAsset({ id: 'a1', status: 'Available' })];
    const bookings = [
      makeBooking({
        id: 'b-draft',
        status: 'Draft',
        assetId: 'a1',
        rawStartDate: '2026-12-23',
        rawEndDate: '2026-12-25',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 1000 }],
      }),
      makeBooking({
        id: 'b-cancel',
        status: 'Cancelled',
        assetId: 'a1',
        rawStartDate: '2026-12-23',
        rawEndDate: '2026-12-25',
        rentedAssets: [{ id: 'a1', name: 'A1', rate: 1000 }],
      }),
    ];

    const stats = computeDashboardFleetAvailability(assets, bookings, refToday);
    expect(stats.availablePct).toBe(100);
    expect(stats.bookedTodayCount).toBe(0);
  });
});

describe('getBookingAssetIssue', () => {
  it('flags missing/deleted assets and archived assets', () => {
    expect(getBookingAssetIssue(makeBooking({ rentedAssets: [] }))?.kind).toBe('missing');
    expect(
      getBookingAssetIssue(
        makeBooking({ rentedAssets: [{ id: 'a1', name: 'FX3', rate: 1000, status: 'Archived' }] }),
      ),
    ).toMatchObject({
      kind: 'archived',
      assetName: 'FX3',
    });
    expect(
      getBookingAssetIssue(
        makeBooking({ rentedAssets: [{ id: 'a1', name: 'FX3', rate: 1000, status: 'Available' }] }),
      ),
    ).toBeNull();
  });

  it('disables handover and return agenda actions for orphaned and archived bookings', () => {
    const refToday = new Date(2026, 11, 18, 10, 0, 0);
    const todayItems = buildTodayAgendaItems(
      [
        makeBooking({
          id: 'orphan',
          status: 'Ready for Pickup',
          rawStartDate: '2026-12-18',
          rawEndDate: '2026-12-20',
          rentedAssets: [],
        }),
        makeBooking({
          id: 'archived',
          status: 'Active',
          rawStartDate: '2026-12-15',
          rawEndDate: '2026-12-18',
          rentedAssets: [{ id: 'a1', name: 'FX3', rate: 1000, status: 'Archived' }],
        }),
      ],
      new Set(),
      refToday,
    );

    expect(todayItems[0]).toMatchObject({
      id: 'start-orphan',
      isDisabled: true,
      actionText: 'Asset Deleted',
    });
    expect(todayItems[0]?.disabledReason).toMatch(/deleted or is missing/i);
    expect(todayItems[1]).toMatchObject({
      id: 'end-archived',
      isDisabled: true,
      actionText: 'Asset Archived',
    });
    expect(todayItems[1]?.disabledReason).toMatch(/archived/i);
  });
});

describe('lateFee (12:00 PM local, 60m grace, hourly proration rounded to nearest rupee)', () => {
  it('charges nothing when returned on time or within 60-minute grace period', () => {
    const endDate = new Date(2026, 11, 20, 12, 0, 0);
    const onTime = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 11, 45, 0),
      dailyRateSum: 2400,
    });
    expect(onTime.isLate).toBe(false);
    expect(onTime.calculatedFee).toBe(0);

    const withinGrace = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 13, 0, 0), // exactly 60m after 12:00 PM
      dailyRateSum: 2400,
    });
    expect(withinGrace.isLate).toBe(false);
    expect(withinGrace.calculatedFee).toBe(0);
  });

  it('prorates hourly using ceil(billable hours) and rounds to nearest whole rupee', () => {
    const endDate = new Date(2026, 11, 20, 12, 0, 0);

    // 1h 15m late -> 15m billable -> 1 billable hour * (2400 / 24) = 100
    const oneHour = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 13, 15, 0),
      dailyRateSum: 2400,
    });
    expect(oneHour.isLate).toBe(true);
    expect(oneHour.billableOverdueHours).toBe(1);
    expect(oneHour.calculatedFee).toBe(100);

    // 2h 30m late -> 1h 30m billable -> 2 billable hours * (2500 / 24 = 104.1667) = 208.33 -> 208
    const twoHours = calculateLateFee({
      scheduledEndDate: endDate,
      actualReturnAt: new Date(2026, 11, 20, 14, 30, 0),
      dailyRateSum: 2500,
    });
    expect(twoHours.isLate).toBe(true);
    expect(twoHours.billableOverdueHours).toBe(2);
    expect(twoHours.calculatedFee).toBe(208);

    // Exact return_at overdue check respects return_at + 60m grace
    const activeBooking = makeBooking({
      status: 'Active',
      rawEndDate: '2026-12-20T06:30:00.000Z', // 12:00 PM IST
      returnAt: '2026-12-20T06:30:00.000Z',
    });
    expect(isBookingOverdueReturn(activeBooking, new Date('2026-12-20T07:15:00.000Z'))).toBe(false); // 12:45 PM IST
    expect(isBookingOverdueReturn(activeBooking, new Date('2026-12-20T07:35:00.000Z'))).toBe(true); // 1:05 PM IST
  });
});

describe('agenda builders', () => {
  it('generates today handover and return items cleanly', () => {
    const refToday = new Date('2026-12-18T04:30:00.000Z'); // 10:00 AM IST
    const bookings = [
      makeBooking({
        id: 'b1',
        status: 'Ready for Pickup',
        deliveryType: 'Delivery',
        rawStartDate: '2026-12-18T04:30:00.000Z',
        rawEndDate: '2026-12-20T06:30:00.000Z',
        bookingTimezone: 'Asia/Kolkata',
      }),
      makeBooking({
        id: 'b2',
        status: 'Active',
        rawStartDate: '2026-12-15T04:30:00.000Z',
        rawEndDate: '2026-12-18T06:30:00.000Z',
        bookingTimezone: 'Asia/Kolkata',
      }),
    ];

    const todayItems = buildTodayAgendaItems(bookings, new Set(['start-b1']), refToday, 'Asia/Kolkata');
    expect(todayItems).toHaveLength(2);
    expect(todayItems[0]).toMatchObject({
      id: 'start-b1',
      type: 'DELIVERY',
      time: '10:00 AM',
      isCompleted: true,
    });
    expect(todayItems[1]).toMatchObject({
      id: 'end-b2',
      type: 'RETURN',
      time: '12:00 PM',
      isCompleted: false,
    });

    const calendarItems = buildCalendarAgendaItems(
      [
        ...bookings,
        makeBooking({
          id: 'b-future',
          status: 'Ready for Pickup',
          rawStartDate: '2026-12-25T04:30:00.000Z',
          rawEndDate: '2026-12-27T06:30:00.000Z',
          bookingTimezone: 'Asia/Kolkata',
        }),
      ],
      refToday,
      'Asia/Kolkata',
    );
    expect(calendarItems).toHaveLength(6);
    const futureHandover = calendarItems.find((i) => i.id === 'start-b-future');
    expect(futureHandover).toMatchObject({
      isDisabled: false,
      isEarlyHandover: true,
      actionText: 'Hand Over Early',
    });
    const futureReturn = calendarItems.find((i) => i.id === 'end-b-future');
    expect(futureReturn).toMatchObject({
      time: '12:00 PM',
      isDisabled: true,
      disabledReason: 'Hand over item before marking returned.',
    });
  });
});

describe('analyticsExport', () => {
  it('escapes quotes in CSV output', () => {
    const csv = buildAnalyticsCsv(
      { summary: { totalProfit: '₹1,000' } },
      [{ month: 'Dec', value: 1000 }],
      [
        {
          id: 'SKU"1',
          name: 'Cam "Pro"',
          image: '',
          utilization: '50%',
          insurance: 'Yes',
          earnings: '₹1,000',
        },
      ],
    );
    expect(csv).toContain('"Cam ""Pro"""');
    expect(csv).toContain('"Dec","1000"');
  });
});
