import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BookingDetailsModal } from '@/components/shared/BookingDetailsModal';
import { bookingsApi } from '@/api';
import { queryKeys } from '@/hooks/queries/queryKeys';
import type { Booking } from '@/types';
import type { PaymentLedgerResponse } from '@/types/api';

vi.mock('@/api', () => ({
  bookingsApi: {
    listPayments: vi.fn(),
    addPayment: vi.fn(),
    reversePayment: vi.fn(),
    ensureShareToken: vi.fn(),
    extend: vi.fn(),
  },
}));

const mockedBookingsApi = vi.mocked(bookingsApi);

const booking: Booking = {
  id: 'b-gst-1',
  customerName: 'Asha Rao',
  customerEmail: 'asha@example.com',
  customerTier: 'Standard',
  assetName: 'Sony FX3',
  assetId: 'asset-fx3',
  startDate: 'Dec 23, 2026',
  endDate: 'Dec 23, 2026',
  rawStartDate: '2026-12-23T06:00:00Z',
  rawEndDate: '2026-12-23T18:00:00Z',
  status: 'Active',
  details: '',
  total: 2950,
  subtotal: 2500,
  discount: 0,
  taxAmount: 450,
  taxRate: 18,
  taxName: 'GST',
  securityDeposit: 5000,
  deliveryType: 'Pickup',
  insuranceType: 'None',
  rentedAssets: [{ id: 'asset-fx3', name: 'Sony FX3', rate: 2500, status: 'Rented' }],
};

describe('BookingDetailsModal GST summary & live ledger updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows 2500 + 450 GST + 500 late + 750 damage = 4200, due 3200, refundable 5000, updating live without reload', async () => {
    let currentResponse: PaymentLedgerResponse = {
      payments: [
        {
          id: 'p-rent',
          booking_id: 'b-gst-1',
          tenant_id: 't-1',
          amount: 2950,
          kind: 'rent_charge',
          direction: 1,
          reversal_of: null,
          method: 'System',
          paid_at: '2026-12-23T06:00:00Z',
          note: 'Rental charge',
          created_at: '2026-12-23T06:00:00Z',
        },
        {
          id: 'p-dep',
          booking_id: 'b-gst-1',
          tenant_id: 't-1',
          amount: 5000,
          kind: 'deposit_hold',
          direction: 1,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-23T06:05:00Z',
          note: 'Security deposit',
          created_at: '2026-12-23T06:05:00Z',
        },
      ],
      summary: {
        rentCharged: 2950,
        lateFees: 0,
        damageFees: 0,
        extraFees: 0,
        totalCharged: 2950,
        paymentsCollected: 0,
        depositApplied: 0,
        collected: 0,
        amountDue: 2950,
        overpaid: 0,
        depositHeld: 5000,
        depositRefunded: 0,
        depositBalance: 5000,
      },
    };

    mockedBookingsApi.listPayments.mockImplementation(async () => currentResponse);

    const addSequence = [
      {
        payment: {
          id: 'p-pay-1000',
          booking_id: 'b-gst-1',
          tenant_id: 't-1',
          amount: 1000,
          kind: 'balance' as const,
          direction: 1 as const,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-23T10:00:00Z',
          note: 'Partial payment',
          created_at: '2026-12-23T10:00:00Z',
        },
        summary: {
          ...currentResponse.summary,
          paymentsCollected: 1000,
          collected: 1000,
          amountDue: 1950,
        },
      },
      {
        payment: {
          id: 'p-late-500',
          booking_id: 'b-gst-1',
          tenant_id: 't-1',
          amount: 500,
          kind: 'late_fee' as const,
          direction: 1 as const,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-23T11:00:00Z',
          note: 'Late return fee',
          created_at: '2026-12-23T11:00:00Z',
        },
        summary: {
          ...currentResponse.summary,
          lateFees: 500,
          extraFees: 500,
          totalCharged: 3450,
          paymentsCollected: 1000,
          collected: 1000,
          amountDue: 2450,
        },
      },
      {
        payment: {
          id: 'p-dmg-750',
          booking_id: 'b-gst-1',
          tenant_id: 't-1',
          amount: 750,
          kind: 'damage_fee' as const,
          direction: 1 as const,
          reversal_of: null,
          method: 'UPI',
          paid_at: '2026-12-23T12:00:00Z',
          note: 'Lens hood crack',
          created_at: '2026-12-23T12:00:00Z',
        },
        summary: {
          ...currentResponse.summary,
          lateFees: 500,
          damageFees: 750,
          extraFees: 1250,
          totalCharged: 4200,
          paymentsCollected: 1000,
          collected: 1000,
          amountDue: 3200,
        },
      },
    ];

    let step = 0;
    mockedBookingsApi.addPayment.mockImplementation(async () => {
      const next = addSequence[step++];
      // Update backing store for background refetch as well
      currentResponse = {
        payments: [next.payment, ...currentResponse.payments],
        summary: next.summary,
      };
      return next;
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    render(
      <QueryClientProvider client={queryClient}>
        <BookingDetailsModal booking={booking} currencySymbol="₹" onClose={vi.fn()} />
      </QueryClientProvider>,
    );

    const summaryHeading = await screen.findByRole('heading', { name: 'Payment Summary' });
    const summaryBox = summaryHeading.parentElement!;

    expect(within(summaryBox).getByText('Rental Subtotal')).toBeInTheDocument();
    expect(within(summaryBox).getByText('₹2500.00')).toBeInTheDocument();
    expect(within(summaryBox).getByText('GST (18%)')).toBeInTheDocument();
    expect(within(summaryBox).getByText('₹450.00')).toBeInTheDocument();
    expect(within(within(summaryBox).getByText('Total Charged').parentElement!).getByText('₹2950.00')).toBeInTheDocument();

    const submitEntry = async (kind: string, amount: string) => {
      fireEvent.click(screen.getByRole('button', { name: /Add Entry/i }));
      fireEvent.change(screen.getByLabelText('Entry type'), { target: { value: kind } });
      fireEvent.change(screen.getByLabelText('Amount'), { target: { value: amount } });
      fireEvent.click(screen.getByRole('button', { name: /Save Entry/i }));
    };

    await submitEntry('balance', '1000');
    await waitFor(() => {
      expect(
        within(within(summaryBox).getByText('Total Collected').parentElement!).getByText('₹1000.00'),
      ).toBeInTheDocument();
    });

    await submitEntry('late_fee', '500');
    await waitFor(() => {
      expect(
        within(within(summaryBox).getByText('Late Fees').parentElement!).getByText('+₹500.00'),
      ).toBeInTheDocument();
    });

    await submitEntry('damage_fee', '750');
    await waitFor(() => {
      expect(
        within(within(summaryBox).getByText('Damage Fees').parentElement!).getByText('+₹750.00'),
      ).toBeInTheDocument();
    });

    // Final exact totals: 2500 + 450 + 500 + 750 = 4200, collected 1000, due 3200, refundable 5000
    expect(within(within(summaryBox).getByText('Total Charged').parentElement!).getByText('₹4200.00')).toBeInTheDocument();
    expect(within(within(summaryBox).getByText('Total Collected').parentElement!).getByText('₹1000.00')).toBeInTheDocument();
    expect(within(within(summaryBox).getByText('Balance Due').parentElement!).getByText('₹3200.00')).toBeInTheDocument();
    expect(within(within(summaryBox).getByText('Deposit Refundable').parentElement!).getByText('₹5000.00')).toBeInTheDocument();

    // Dashboard metrics and booking caches were invalidated with refetchType: 'all'
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: queryKeys.dashboardMetrics,
        refetchType: 'all',
      }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: queryKeys.bookings,
      }),
    );
  });
});
