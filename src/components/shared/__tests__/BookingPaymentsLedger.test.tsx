import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BookingPaymentsLedger } from '@/components/shared/BookingPaymentsLedger';
import { bookingsApi } from '@/api';
import type { PaymentLedgerResponse } from '@/types/api';

vi.mock('@/api', () => ({
  bookingsApi: {
    listPayments: vi.fn(),
    addPayment: vi.fn(),
    reversePayment: vi.fn(),
  },
}));

const mockedBookingsApi = vi.mocked(bookingsApi);

function renderLedger(props?: Partial<React.ComponentProps<typeof BookingPaymentsLedger>>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <BookingPaymentsLedger
        bookingId="b-1"
        currencySymbol="₹"
        defaultPendingAmount={0}
        defaultDepositAmount={0}
        {...props}
      />
    </QueryClientProvider>,
  );
}

const baseResponse: PaymentLedgerResponse = {
  payments: [
    {
      id: 'p-rent',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 2950,
      kind: 'rent_charge',
      direction: 1,
      reversal_of: null,
      method: 'System',
      paid_at: '2026-12-20T10:00:00Z',
      note: 'Rental charge',
      created_at: '2026-12-20T10:00:00Z',
    },
    {
      id: 'p-credit',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 100,
      kind: 'rent_credit',
      direction: 1,
      reversal_of: null,
      method: 'System',
      paid_at: '2026-12-20T10:05:00Z',
      note: 'Adjustment',
      created_at: '2026-12-20T10:05:00Z',
    },
    {
      id: 'p-bal',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 1000,
      kind: 'balance',
      direction: 1,
      reversal_of: null,
      method: 'UPI',
      paid_at: '2026-12-20T11:00:00Z',
      note: 'Part payment',
      created_at: '2026-12-20T11:00:00Z',
    },
    {
      id: 'p-adv-orig',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 500,
      kind: 'advance',
      direction: 1,
      reversal_of: null,
      method: 'Cash',
      paid_at: '2026-12-19T09:00:00Z',
      note: 'Wrong cash entry',
      created_at: '2026-12-19T09:00:00Z',
    },
    {
      id: 'p-adv-rev',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 500,
      kind: 'advance',
      direction: -1,
      reversal_of: 'p-adv-orig',
      method: 'Cash',
      paid_at: '2026-12-19T09:30:00Z',
      note: 'Duplicate cash',
      created_at: '2026-12-19T09:30:00Z',
    },
    {
      id: 'p-dep',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 5000,
      kind: 'deposit_hold',
      direction: 1,
      reversal_of: null,
      method: 'UPI',
      paid_at: '2026-12-20T10:15:00Z',
      note: 'Security deposit',
      created_at: '2026-12-20T10:15:00Z',
    },
    {
      id: 'p-late',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 500,
      kind: 'late_fee',
      direction: 1,
      reversal_of: null,
      method: 'System',
      paid_at: '2026-12-21T10:00:00Z',
      note: 'Late return',
      created_at: '2026-12-21T10:00:00Z',
    },
    {
      id: 'p-dmg',
      booking_id: 'b-1',
      tenant_id: 't-1',
      amount: 750,
      kind: 'damage_fee',
      direction: 1,
      reversal_of: null,
      method: 'System',
      paid_at: '2026-12-21T10:05:00Z',
      note: 'Scratched lens cap',
      created_at: '2026-12-21T10:05:00Z',
    },
  ],
  summary: {
    rentCharged: 2950,
    lateFees: 500,
    damageFees: 750,
    extraFees: 1250,
    totalCharged: 4200,
    paymentsCollected: 1000,
    depositApplied: 0,
    collected: 1000,
    amountDue: 3200,
    overpaid: 0,
    depositHeld: 5000,
    depositRefunded: 0,
    depositBalance: 5000,
  },
};

describe('BookingPaymentsLedger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders all 5 summary pills accurately', async () => {
    mockedBookingsApi.listPayments.mockResolvedValue(baseResponse);
    renderLedger();

    await waitFor(() => {
      expect(screen.getByText('Amount Due')).toBeInTheDocument();
    });
    expect(within(screen.getByText('Amount Due').parentElement!).getByText('₹3,200')).toBeInTheDocument();
    expect(within(screen.getByText('Collected').parentElement!).getByText('₹1,000')).toBeInTheDocument();
    expect(within(screen.getByText('Deposit Refundable').parentElement!).getByText('₹5,000')).toBeInTheDocument();
    expect(within(screen.getByText('Late/Damage Fees').parentElement!).getByText('₹1,250')).toBeInTheDocument();
    expect(within(screen.getByText('Deposit Held').parentElement!).getByText('₹5,000')).toBeInTheDocument();
  });

  it('prefills Apply Deposit to Balance with min(depositBalance, amountDue) and method Deposit', async () => {
    mockedBookingsApi.listPayments.mockResolvedValue({
      ...baseResponse,
      summary: {
        ...baseResponse.summary,
        depositBalance: 1500,
        amountDue: 3200,
      },
    });
    renderLedger();

    const applyBtn = await screen.findByRole('button', {
      name: /Apply Deposit to Balance \(₹1,500\)/i,
    });
    fireEvent.click(applyBtn);

    expect(screen.getByLabelText('Entry type')).toHaveValue('deposit_applied');
    expect(screen.getByLabelText('Amount')).toHaveValue(1500);
    expect(screen.getByLabelText('Payment method')).toHaveValue('Deposit');

    // Manual add dropdown must never include rent_charge or rent_credit
    const options = Array.from(
      (screen.getByLabelText('Entry type') as HTMLSelectElement).options,
    ).map((opt) => opt.value);
    expect(options).not.toContain('rent_charge');
    expect(options).not.toContain('rent_credit');
  });

  it('hides Reverse on rent_charge, rent_credit, reversal rows, and already-reversed rows', async () => {
    mockedBookingsApi.listPayments.mockResolvedValue(baseResponse);
    renderLedger();

    await waitFor(() => {
      expect(screen.getByText('Rent Charge')).toBeInTheDocument();
    });

    // Marked as Reversed + Reversal badge
    expect(screen.getByText('Reversed')).toBeInTheDocument();
    expect(screen.getByText('Reversal · Advance')).toBeInTheDocument();

    // Hidden on rent_charge, rent_credit, advance (already reversed), and reversal row
    expect(screen.queryByRole('button', { name: 'Reverse Rent Charge entry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reverse Rent Credit entry' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reverse Advance entry' })).toBeNull();

    // Visible on reversible manual entries
    expect(screen.getByRole('button', { name: 'Reverse Balance entry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reverse Deposit Hold entry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reverse Late Fee entry' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reverse Damage Fee entry' })).toBeInTheDocument();
  });

  it('submits inline reversal with reason and displays warning banner when balanceAfterReversal > 0', async () => {
    mockedBookingsApi.listPayments.mockResolvedValue(baseResponse);
    mockedBookingsApi.reversePayment.mockResolvedValue({
      reversal: {
        ...baseResponse.payments[2],
        id: 'p-bal-rev',
        direction: -1,
        reversal_of: 'p-bal',
      },
      summary: {
        ...baseResponse.summary,
        paymentsCollected: 0,
        collected: 0,
        amountDue: 4200,
      },
      balanceAfterReversal: 4200,
    });

    renderLedger();

    const reverseBtn = await screen.findByRole('button', { name: 'Reverse Balance entry' });
    fireEvent.click(reverseBtn);

    fireEvent.change(screen.getByLabelText('Reversal reason'), {
      target: { value: 'Cheque bounced' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Reverse' }));

    await waitFor(() => {
      expect(mockedBookingsApi.reversePayment).toHaveBeenCalledWith(
        'b-1',
        'p-bal',
        'Cheque bounced',
      );
    });

    expect(
      await screen.findByText(/Balance due ₹4,200 after reversal — review before handover\./i),
    ).toBeInTheDocument();
  });

  it('hides Apply Deposit, Hold Deposit, and Add Entry on cancelled bookings while showing Refund Deposit and Advance Paid callout', async () => {
    mockedBookingsApi.listPayments.mockResolvedValue({
      payments: [
        {
          id: 'p-rent',
          booking_id: 'b-1',
          tenant_id: 't-1',
          amount: 2950,
          kind: 'rent_charge',
          direction: 1,
          reversal_of: null,
          method: 'System',
          paid_at: '2026-12-20T10:00:00Z',
          note: 'Rental charge',
          created_at: '2026-12-20T10:00:00Z',
        },
        {
          id: 'p-credit',
          booking_id: 'b-1',
          tenant_id: 't-1',
          amount: 2950,
          kind: 'rent_credit',
          direction: 1,
          reversal_of: null,
          method: 'System',
          paid_at: '2026-12-21T10:00:00Z',
          note: 'Booking cancelled before handover — rental charge reversed',
          created_at: '2026-12-21T10:00:00Z',
        },
        {
          id: 'p-adv',
          booking_id: 'b-1',
          tenant_id: 't-1',
          amount: 1000,
          kind: 'advance',
          direction: 1,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-20T10:05:00Z',
          note: 'Advance received',
          created_at: '2026-12-20T10:05:00Z',
        },
        {
          id: 'p-dep',
          booking_id: 'b-1',
          tenant_id: 't-1',
          amount: 5000,
          kind: 'deposit_hold',
          direction: 1,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-20T10:10:00Z',
          note: 'Deposit collected',
          created_at: '2026-12-20T10:10:00Z',
        },
      ],
      summary: {
        rentCharged: 0,
        lateFees: 0,
        damageFees: 0,
        extraFees: 0,
        totalCharged: 0,
        paymentsCollected: 1000,
        depositApplied: 0,
        collected: 1000,
        amountDue: 0,
        overpaid: 1000,
        depositHeld: 5000,
        depositRefunded: 0,
        depositBalance: 5000,
      },
    });

    renderLedger({ isClosed: true, defaultPendingAmount: 0, defaultDepositAmount: 5000 });

    expect(await screen.findByText(/Advance paid: ₹1,000\./i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Refund Deposit \(₹5,000\)/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Apply Deposit to Balance/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hold Deposit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Entry/i })).not.toBeInTheDocument();
  });
});
