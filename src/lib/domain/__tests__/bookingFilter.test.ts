import { describe, expect, it } from 'vitest';
import { filterBookingsByQueryAndTab } from '@/lib/domain/bookingFilter';
import type { Booking } from '@/types';

function makeBooking(overrides: Partial<Booking> & { id: string; status: Booking['status'] }): Booking {
  return {
    customerId: 'c1',
    customerName: 'Asha Rao',
    customerEmail: 'asha@example.com',
    customerTier: 'Standard',
    assetName: 'Sony FX3',
    startDate: '30 Dec 2026',
    endDate: '31 Dec 2026',
    rawStartDate: '2026-12-30T12:00:00Z',
    rawEndDate: '2026-12-31T12:00:00Z',
    details: '',
    total: 2500,
    deliveryType: 'Pickup',
    insuranceType: 'None',
    rentedAssets: [{ id: 'a1', name: 'Sony FX3', sku: 'CAM-FX3-01', rate: 2500 }],
    ...overrides,
  };
}

describe('filterBookingsByQueryAndTab (global search scope)', () => {
  const bookings: Booking[] = [
    makeBooking({
      id: 'up-1',
      status: 'Ready for Pickup',
      customerName: 'Upcoming Client',
      assetName: 'Canon R5',
      rentedAssets: [{ id: 'a2', name: 'Canon R5', sku: 'CAM-R5-02', rate: 2000 }],
    }),
    makeBooking({
      id: 'comp-1',
      status: 'Completed',
      customerName: 'Completed Client',
      customerEmail: 'done@example.com',
      assetName: 'Aputure 600D',
      rentedAssets: [{ id: 'a3', name: 'Aputure 600D', sku: 'LGT-600D-01', rate: 1500 }],
    }),
    makeBooking({
      id: 'canc-1',
      status: 'Cancelled',
      customerName: 'Cancelled Client',
      assetName: 'DJI RS4',
      rentedAssets: [{ id: 'a4', name: 'DJI RS4', sku: 'GMB-RS4-09', rate: 900 }],
    }),
    makeBooking({
      id: 'draft-1',
      status: 'Draft',
      customerName: 'Draft Client',
      assetName: 'Sennheiser MKH416',
    }),
  ];

  it('finds a Completed booking while searching from the Upcoming tab without tab hunting', () => {
    const results = filterBookingsByQueryAndTab(bookings, 'Completed Client', 'Upcoming');
    expect(results.map((b) => b.id)).toEqual(['comp-1']);

    const bySku = filterBookingsByQueryAndTab(bookings, 'LGT-600D-01', 'Upcoming');
    expect(bySku.map((b) => b.id)).toEqual(['comp-1']);

    const byCancelled = filterBookingsByQueryAndTab(bookings, 'Cancelled Client', 'Upcoming');
    expect(byCancelled.map((b) => b.id)).toEqual(['canc-1']);

    const byDraft = filterBookingsByQueryAndTab(bookings, 'Draft Client', 'Active');
    expect(byDraft.map((b) => b.id)).toEqual(['draft-1']);
  });

  it('returns all bookings under All tab when search is empty, and scopes strictly by tab otherwise', () => {
    expect(filterBookingsByQueryAndTab(bookings, '', 'All')).toHaveLength(4);
    expect(filterBookingsByQueryAndTab(bookings, '   ', 'All')).toHaveLength(4);
    expect(filterBookingsByQueryAndTab(bookings, '', 'Upcoming').map((b) => b.id)).toEqual(['up-1']);
    expect(filterBookingsByQueryAndTab(bookings, '', 'Completed').map((b) => b.id)).toEqual([
      'comp-1',
      'canc-1',
    ]);
    expect(filterBookingsByQueryAndTab(bookings, '', 'Drafts').map((b) => b.id)).toEqual([
      'draft-1',
    ]);
  });
});
