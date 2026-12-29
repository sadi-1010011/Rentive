import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ItemsStep } from '@/components/bookings/BookingWizard/ItemsStep';
import { ReviewStep } from '@/components/bookings/BookingWizard/ReviewStep';
import { TodayAgendaList } from '@/components/dashboard/TodayAgendaList';
import {
  buildCalendarAgendaItems,
  formatShopDateTime,
  formatShopRange,
  getConflictingAssetIds,
  getConflictingBookingDetails,
  parseShopLocalToUtcIso,
  type ConflictSummary,
} from '@/lib/domain';
import type { Asset, Booking, Customer } from '@/types';

const assetA: Asset = {
  id: 'asset-fx3',
  name: 'Sony FX3',
  category: 'Cinema',
  sku: 'FX3-01',
  image: '/default-asset.svg',
  rate: 2500,
  replacementValue: 350000,
  healthScore: 100,
  status: 'Available',
  utilization: 0,
};

const customerA: Customer = {
  id: 'cust-asha',
  name: 'Asha Rao',
  email: 'asha@example.com',
  phone: '9876543210',
  tier: 'Standard',
};

const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'b1111111-1111-4111-8111-111111111111',
  customerName: 'Asha Rao',
  customerEmail: 'asha@example.com',
  customerTier: 'Standard',
  assetName: 'Sony FX3',
  assetId: 'asset-fx3',
  startDate: '5 Jan 2027',
  endDate: '5 Jan 2027',
  rawStartDate: parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata'),
  rawEndDate: parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
  pickupAt: parseShopLocalToUtcIso('2027-01-05', '10:00', 'Asia/Kolkata'),
  returnAt: parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
  bookingTimezone: 'Asia/Kolkata',
  status: 'Active',
  details: '',
  total: 2500,
  deliveryType: 'Pickup',
  insuranceType: 'None',
  rentedAssets: [{ id: 'asset-fx3', name: 'Sony FX3', rate: 2500 }],
  ...overrides,
});

describe('Pickup/return residual fixes', () => {
  it('ItemsStep names conflicting asset, customer, ref, and exact IST pickup→return; back-to-back stays available', () => {
    const existing = [makeBooking()];
    const overlapStart = parseShopLocalToUtcIso('2027-01-05', '17:00', 'Asia/Kolkata');
    const overlapEnd = parseShopLocalToUtcIso('2027-01-05', '19:00', 'Asia/Kolkata');

    const conflictIds = getConflictingAssetIds(existing, overlapStart, overlapEnd);
    const details = getConflictingBookingDetails(
      existing,
      Array.from(conflictIds),
      overlapStart,
      overlapEnd,
      null,
      0,
      'Asia/Kolkata',
    );
    const conflictMap = new Map<string, ConflictSummary[]>();
    for (const d of details) {
      conflictMap.set(d.assetId, [...(conflictMap.get(d.assetId) || []), d]);
    }

    const { rerender } = render(
      <ItemsStep
        assets={[assetA]}
        conflictingAssetIds={conflictIds}
        conflictDetailsByAssetId={conflictMap}
        selectedAssets={[]}
        startDate="5 Jan 2027"
        endDate="5 Jan 2027"
        durationDays={1}
        currencySymbol="₹"
        showMobilePortal={false}
        onOpenCalendarPicker={vi.fn()}
        onAddAsset={vi.fn()}
        onRemoveAssetByName={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

    expect(screen.getByText('Booked · 0 avail')).toBeInTheDocument();
    const conflictNotice = screen.getByRole('status');
    expect(conflictNotice).toHaveTextContent('Sony FX3');
    expect(conflictNotice).toHaveTextContent('Asha Rao');
    expect(conflictNotice).toHaveTextContent('#B1111111');
    expect(conflictNotice).toHaveTextContent('5 Jan 2027, 10:00 AM → 5 Jan 2027, 6:00 PM IST');

    // Back-to-back starting at exact return time (6:00 PM IST) is allowed
    const b2bStart = parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata');
    const b2bEnd = parseShopLocalToUtcIso('2027-01-05', '22:00', 'Asia/Kolkata');
    const b2bIds = getConflictingAssetIds(existing, b2bStart, b2bEnd);
    expect(b2bIds.size).toBe(0);

    rerender(
      <ItemsStep
        assets={[assetA]}
        conflictingAssetIds={b2bIds}
        conflictDetailsByAssetId={new Map()}
        selectedAssets={[]}
        startDate="5 Jan 2027"
        endDate="5 Jan 2027"
        durationDays={1}
        currencySymbol="₹"
        showMobilePortal={false}
        onOpenCalendarPicker={vi.fn()}
        onAddAsset={vi.fn()}
        onRemoveAssetByName={vi.fn()}
        onContinue={vi.fn()}
      />,
    );

    expect(screen.getByText('1 avail')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ReviewStep shows IST timezone label on pickup, return, and actual handover time', () => {
    render(
      <ReviewStep
        customer={customerA}
        selectedAssets={[assetA]}
        startDate="5 Jan 2027"
        endDate="6 Jan 2027"
        pickupTimeLabel="10:00 AM"
        returnTimeLabel="6:00 PM"
        timezone="Asia/Kolkata"
        timezoneLabel="IST"
        durationDays={2}
        deliveryType="Pickup"
        discountType="Rupees"
        discountValue=""
        discountAmount={0}
        rentSubtotal={5000}
        netTotal={5000}
        advanceNum={0}
        depositNum={5000}
        balanceDue={5000}
        payingNow={5000}
        currencySymbol="₹"
        isEditingDraft={false}
        isSubmitting={false}
        showMobilePortal={false}
        actualHandoverAt="2027-01-05T04:30:00.000Z"
        onEditStep={vi.fn()}
        onConfirmBooking={vi.fn()}
      />,
    );

    expect(screen.getByText('10:00 AM IST')).toBeInTheDocument();
    expect(screen.getByText('6:00 PM IST')).toBeInTheDocument();
    expect(screen.getByText('5 Jan 2027, 10:00 AM IST')).toBeInTheDocument();
  });

  it('sorts calendar agenda chronologically and keeps pickup/return labels attached to the right booking', () => {
    const eveningBooking = makeBooking({
      id: 'b-evening',
      assetName: 'Evening Gimbal',
      customerName: 'Vikram',
      status: 'Active',
      pickupAt: parseShopLocalToUtcIso('2027-01-05', '18:00', 'Asia/Kolkata'),
      returnAt: parseShopLocalToUtcIso('2027-01-05', '21:00', 'Asia/Kolkata'),
    });
    const morningBooking = makeBooking({
      id: 'b-morning',
      assetName: 'Morning Camera',
      customerName: 'Meera',
      status: 'Ready for Pickup',
      pickupAt: parseShopLocalToUtcIso('2027-01-05', '09:00', 'Asia/Kolkata'),
      returnAt: parseShopLocalToUtcIso('2027-01-05', '12:00', 'Asia/Kolkata'),
    });
    const middayBooking = makeBooking({
      id: 'b-midday',
      assetName: 'Midday Lens',
      customerName: 'Arjun',
      status: 'Active',
      pickupAt: parseShopLocalToUtcIso('2027-01-05', '12:00', 'Asia/Kolkata'),
      returnAt: parseShopLocalToUtcIso('2027-01-05', '15:00', 'Asia/Kolkata'),
    });

    const ref = new Date(parseShopLocalToUtcIso('2027-01-05', '08:00', 'Asia/Kolkata'));
    const items = buildCalendarAgendaItems(
      [eveningBooking, middayBooking, morningBooking],
      ref,
      'Asia/Kolkata',
    );

    expect(
      items.map((i) => ({
        bookingId: i.bookingId,
        type: i.type,
        time: i.time,
        tz: i.timezoneLabel,
      })),
    ).toEqual([
      { bookingId: 'b-morning', type: 'HANDOVER', time: '9:00 AM', tz: 'IST' },
      { bookingId: 'b-midday', type: 'HANDOVER', time: '12:00 PM', tz: 'IST' },
      { bookingId: 'b-morning', type: 'RETURN', time: '12:00 PM', tz: 'IST' },
      { bookingId: 'b-midday', type: 'RETURN', time: '3:00 PM', tz: 'IST' },
      { bookingId: 'b-evening', type: 'HANDOVER', time: '6:00 PM', tz: 'IST' },
      { bookingId: 'b-evening', type: 'RETURN', time: '9:00 PM', tz: 'IST' },
    ]);
  });

  it('TodayAgendaList displays IST timezone label next to event time', () => {
    const items = buildCalendarAgendaItems([makeBooking()], new Date(), 'Asia/Kolkata');
    render(
      <MemoryRouter>
        <TodayAgendaList
          items={items.slice(0, 1)}
          isUpdating={false}
          onViewDetails={vi.fn()}
          onTriggerAction={vi.fn()}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText('10:00')).toBeInTheDocument();
    expect(screen.getByText('AM IST')).toBeInTheDocument();
  });

  it('formats Asia/Kolkata shop times labelled IST regardless of runtime TZ', () => {
    expect(formatShopDateTime('2027-01-05T04:30:00.000Z', 'Asia/Kolkata')).toBe(
      '5 Jan 2027, 10:00 AM IST',
    );
    expect(
      formatShopRange(
        '2027-01-05T04:30:00.000Z',
        '2027-01-05T12:30:00.000Z',
        'Asia/Kolkata',
      ),
    ).toBe('5 Jan 2027, 10:00 AM → 5 Jan 2027, 6:00 PM IST');
  });
});
