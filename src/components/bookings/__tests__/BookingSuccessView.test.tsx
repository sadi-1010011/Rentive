import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { getBookingLedger } from '@/api/mappers';
import { BookingSuccessView } from '@/components/bookings/BookingSuccessView';
import type { Booking, Customer } from '@/types';

const customer: Customer = {
  id: 'c-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  phone: '9876543210',
  tier: 'Standard',
};

describe('BookingSuccessView', () => {
  it('labels security deposit clearly and hides Amount Paid when no advance was collected', () => {
    render(
      <BookingSuccessView
        customer={customer}
        bookingIds={['b-1']}
        advancePaid={0}
        securityDeposit={5000}
        balanceDue={2950}
        currencySymbol="₹"
        onViewDetails={vi.fn()}
        onBackToBookings={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Amount Paid Upfront/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Amount Paid')).not.toBeInTheDocument();
    expect(screen.getByText('Security Deposit (held, refundable)')).toBeInTheDocument();
    expect(screen.getByText('₹5,000')).toBeInTheDocument();
    expect(screen.getByText('₹2,950')).toBeInTheDocument();
  });

  it('shows Amount Paid separately from Security Deposit when an advance was collected', () => {
    render(
      <BookingSuccessView
        customer={customer}
        bookingIds={['b-2']}
        advancePaid={1000}
        securityDeposit={5000}
        balanceDue={1950}
        currencySymbol="₹"
        onViewDetails={vi.fn()}
        onBackToBookings={vi.fn()}
      />,
    );

    expect(screen.queryByText(/Amount Paid Upfront/i)).not.toBeInTheDocument();
    expect(screen.getByText('Amount Paid')).toBeInTheDocument();
    expect(screen.getByText('₹1,000')).toBeInTheDocument();
    expect(screen.getByText('Security Deposit (held, refundable)')).toBeInTheDocument();
    expect(screen.getByText('₹5,000')).toBeInTheDocument();
    expect(screen.getByText('₹1,950')).toBeInTheDocument();
  });

  it('regression: partially-paid booking reads ₹980 due from ledger (same source as detail modal, never ₹0 after wizard reset)', () => {
    const partiallyPaidBooking: Booking = {
      id: 'fabd8b67-ea8d-4b38-924c-981527ced937',
      customerId: customer.id,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      customerTier: customer.tier,
      assetName: 'S1TEST Lens Beta',
      startDate: '10 Jan 2027',
      endDate: '10 Jan 2027',
      status: 'Ready for Pickup',
      details: '',
      total: 1180,
      subtotal: 1000,
      taxAmount: 180,
      taxRate: 18,
      advancePaid: 200,
      securityDeposit: 500,
      deliveryType: 'Pickup',
      insuranceType: 'None',
      ledger: {
        rentCharged: 1180,
        lateFees: 0,
        damageFees: 0,
        extraFees: 0,
        totalCharged: 1180,
        paymentsCollected: 200,
        depositApplied: 0,
        collected: 200,
        amountDue: 980,
        overpaid: 0,
        depositHeld: 500,
        depositRefunded: 0,
        depositBalance: 500,
      },
    };

    // Mirrors Bookings.tsx after resetWizardState(): reads strictly from lastCreatedBooking ledger.
    const ledger = getBookingLedger(partiallyPaidBooking);
    const { rerender } = render(
      <BookingSuccessView
        customer={customer}
        bookingIds={[partiallyPaidBooking.id]}
        advancePaid={ledger.paymentsCollected}
        securityDeposit={ledger.depositHeld}
        balanceDue={ledger.amountDue}
        currencySymbol="₹"
        onViewDetails={vi.fn()}
        onBackToBookings={vi.fn()}
      />,
    );

    expect(screen.getByText('Amount Paid')).toBeInTheDocument();
    expect(screen.getByText('₹200')).toBeInTheDocument();
    expect(screen.getByText('₹500')).toBeInTheDocument();
    expect(screen.getByText('Total Balance Due')).toBeInTheDocument();
    expect(screen.getByText('₹980')).toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();

    // Unpaid ₹1,180 booking
    const unpaidBooking: Booking = {
      ...partiallyPaidBooking,
      id: '2b5baaa8-fc4a-4010-a3fb-06cfcae8a8e7',
      advancePaid: 0,
      ledger: {
        ...partiallyPaidBooking.ledger!,
        paymentsCollected: 0,
        collected: 0,
        amountDue: 1180,
      },
    };
    const unpaidLedger = getBookingLedger(unpaidBooking);
    rerender(
      <BookingSuccessView
        customer={customer}
        bookingIds={['2b5baaa8-fc4a-4010-a3fb-06cfcae8a8e7']}
        advancePaid={unpaidLedger.paymentsCollected}
        securityDeposit={unpaidLedger.depositHeld}
        balanceDue={unpaidLedger.amountDue}
        currencySymbol="₹"
        onViewDetails={vi.fn()}
        onBackToBookings={vi.fn()}
      />,
    );
    expect(screen.getByText('₹1,180')).toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  });
});
