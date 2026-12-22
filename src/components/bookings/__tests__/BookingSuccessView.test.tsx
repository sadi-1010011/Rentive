import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BookingSuccessView } from '@/components/bookings/BookingSuccessView';
import type { Customer } from '@/types';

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
    expect(screen.getByText('₹5,000.00')).toBeInTheDocument();
    expect(screen.getByText('₹2,950.00')).toBeInTheDocument();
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
    expect(screen.getByText('₹1,000.00')).toBeInTheDocument();
    expect(screen.getByText('Security Deposit (held, refundable)')).toBeInTheDocument();
    expect(screen.getByText('₹5,000.00')).toBeInTheDocument();
    expect(screen.getByText('₹1,950.00')).toBeInTheDocument();
  });
});
