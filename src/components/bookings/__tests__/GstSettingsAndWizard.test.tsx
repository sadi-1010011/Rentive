import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BillingSettingsCard } from '@/components/profile/BillingSettingsCard';
import { ReviewStep } from '@/components/bookings/BookingWizard/ReviewStep';
import { BookingDetailsModal } from '@/components/shared/BookingDetailsModal';
import { useAppStore } from '@/store/useAppStore';
import { bookingsApi, profileApi } from '@/api';
import type { Asset, Booking, Customer } from '@/types';

vi.mock('@/api', () => ({
  profileApi: {
    updateProfile: vi.fn().mockResolvedValue({ data: { message: 'ok' } }),
  },
  bookingsApi: {
    listPayments: vi.fn(),
    addPayment: vi.fn(),
    reversePayment: vi.fn(),
    ensureShareToken: vi.fn(),
    extend: vi.fn(),
  },
}));

const mockedProfileApi = vi.mocked(profileApi);
const mockedBookingsApi = vi.mocked(bookingsApi);

const freshAsset: Asset = {
  id: '8b53ab05-1234-4567-89ab-cdef01234567',
  name: 'FRESH Camera Test',
  category: 'Cinema',
  sku: 'FRESH-SKU-001',
  image: '/default-asset.svg',
  rate: 2500,
  replacementValue: 150000,
  healthScore: 100,
  status: 'Available',
  utilization: 0,
};

const sampleCustomer: Customer = {
  id: 'cust-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  phone: '9876543210',
  tier: 'Standard',
};

describe('Phase 2 GST Settings, Wizard Review & Booking Detail UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.setState({
      user: {
        id: 'u-1',
        name: 'Shop Owner',
        email: 'owner-login@example.com',
        businessName: 'LensCraft Rentals',
        avatar: '',
        hasCompletedOnboarding: true,
        currency: 'INR',
        timezone: 'IST',
        phone: '+91 9000011111',
        billing: {
          taxEnabled: true,
          taxName: 'GST',
          taxRate: 18,
          taxId: '',
          businessState: '',
          businessEmail: '',
          sacCode: '',
          businessAddress: 'MG Road, Kochi',
          invoicePrefix: 'INV',
          invoiceTerms: '',
          defaultDeliveryFee: 50,
          defaultSecurityDeposit: 5000,
          insuranceBasicRate: 10,
          insurancePremiumRate: 25,
        },
      },
    });
  });

  it('BillingSettingsCard shows missing-state hint, has no hard-coded SAC placeholder, validates digits-only SAC, and persists blank SAC/email', async () => {
    render(<BillingSettingsCard />);

    // Missing Shop State hint is visible when tax is enabled and no state/GSTIN is set
    expect(screen.getByRole('status')).toHaveTextContent(/Set Shop State/i);

    const sacInput = screen.getByLabelText('SAC Code (Optional)') as HTMLInputElement;
    // Placeholder must NOT anchor a specific numeric code
    expect(sacInput.placeholder).not.toMatch(/\d/);

    // Invalid SAC (letters) is rejected client-side
    fireEvent.change(sacInput, { target: { value: '99ABC' } });
    fireEvent.submit(sacInput.closest('form')!);
    expect(mockedProfileApi.updateProfile).not.toHaveBeenCalled();

    // Valid Shop State + blank SAC + blank email saves cleanly
    fireEvent.change(sacInput, { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Shop State (for GST split)'), {
      target: { value: 'Kerala' },
    });
    fireEvent.submit(sacInput.closest('form')!);

    await waitFor(() => {
      expect(mockedProfileApi.updateProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          businessState: 'Kerala',
          sacCode: '',
          businessEmail: '',
        }),
      );
    });

    // Store updated -> missing-state hint disappears
    expect(useAppStore.getState().user?.billing?.businessState).toBe('Kerala');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('ReviewStep shows intra-state CGST+SGST and inter-state IGST cleanly', () => {
    const baseProps = {
      customer: sampleCustomer,
      selectedAssets: [freshAsset],
      startDate: '23 Dec 2026',
      endDate: '23 Dec 2026',
      durationDays: 1,
      deliveryType: 'Pickup' as const,
      discountType: 'Rupees' as const,
      discountValue: '',
      discountAmount: 0,
      rentSubtotal: 2500,
      taxName: 'GST',
      taxRate: 18,
      taxAmount: 450,
      shopState: 'Kerala',
      netTotal: 2950,
      advanceNum: 0,
      depositNum: 5000,
      balanceDue: 2950,
      payingNow: 5000,
      currencySymbol: '₹',
      isEditingDraft: false,
      isSubmitting: false,
      showMobilePortal: false,
      onEditStep: vi.fn(),
      onConfirmBooking: vi.fn(),
    };

    const { rerender } = render(<ReviewStep {...baseProps} placeOfSupply="Kerala" />);
    expect(screen.getByText('Kerala (32)')).toBeInTheDocument();
    expect(screen.getByText('CGST (9%)')).toBeInTheDocument();
    expect(screen.getByText('SGST (9%)')).toBeInTheDocument();
    expect(screen.queryByText('IGST (18%)')).not.toBeInTheDocument();

    rerender(<ReviewStep {...baseProps} placeOfSupply="Karnataka" />);
    expect(screen.getByText('Karnataka (29)')).toBeInTheDocument();
    expect(screen.getByText('IGST (18%)')).toBeInTheDocument();
    expect(screen.queryByText('CGST (9%)')).not.toBeInTheDocument();
    expect(screen.queryByText('SGST (9%)')).not.toBeInTheDocument();
  });

  it('BookingDetailsModal shows SKU (never UUID) and intra-state CGST/SGST split when shop state is set', async () => {
    useAppStore.setState((state) => ({
      user: state.user
        ? {
            ...state.user,
            billing: {
              ...state.user.billing!,
              businessState: 'Kerala',
              taxId: '32AAAAA0000A1Z5',
            },
          }
        : state.user,
    }));

    mockedBookingsApi.listPayments.mockResolvedValue({
      payments: [],
      summary: {
        rentCharged: 2950,
        lateFees: 500,
        damageFees: 750,
        extraFees: 1250,
        totalCharged: 4200,
        paymentsCollected: 1000,
        depositApplied: 3200,
        collected: 4200,
        amountDue: 0,
        overpaid: 0,
        depositHeld: 5000,
        depositRefunded: 0,
        depositBalance: 1800,
      },
    });

    const freshBooking: Booking = {
      id: '0fb68525-0000-4000-8000-000000000000',
      customerName: 'Asha Rao',
      customerEmail: 'asha@example.com',
      customerTier: 'Standard',
      assetName: 'FRESH Camera Test',
      assetId: freshAsset.id,
      startDate: '23 Dec 2026',
      endDate: '23 Dec 2026',
      status: 'Completed',
      details: '',
      total: 2950,
      subtotal: 2500,
      discount: 0,
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      placeOfSupply: 'Kerala',
      securityDeposit: 5000,
      deliveryType: 'Pickup',
      insuranceType: 'None',
      rentedAssets: [
        {
          id: freshAsset.id,
          name: 'FRESH Camera Test',
          sku: 'FRESH-SKU-001',
          rate: 2500,
          status: 'Available',
        },
      ],
    };

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <BookingDetailsModal booking={freshBooking} currencySymbol="₹" onClose={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('FRESH Camera Test')).toBeInTheDocument();
    expect(screen.getByText('FRESH-SKU-001')).toBeInTheDocument();
    expect(screen.queryByText(/8b53ab05/)).not.toBeInTheDocument();

    const summaryBox = screen.getByRole('heading', { name: 'Payment Summary' }).parentElement!;
    expect(within(summaryBox).getByText('Kerala (32)')).toBeInTheDocument();
    expect(within(summaryBox).getByText('CGST (9%)')).toBeInTheDocument();
    expect(within(summaryBox).getByText('SGST (9%)')).toBeInTheDocument();
    expect(within(summaryBox).getAllByText('₹225')).toHaveLength(2);
    await waitFor(() => {
      expect(
        within(within(summaryBox).getByText('Total Charged').parentElement!).getByText('₹4,200'),
      ).toBeInTheDocument();
    });
    expect(
      within(within(summaryBox).getByText('Balance Due').parentElement!).getByText('₹0'),
    ).toBeInTheDocument();
    expect(
      within(within(summaryBox).getByText('Deposit Refundable').parentElement!).getByText('₹1,800'),
    ).toBeInTheDocument();
    expect(within(summaryBox).getByText(/GST-exclusive/i)).toBeInTheDocument();
  });

  it('BookingDetailsModal preserves snapshotted CGST/SGST after shop state changes to Karnataka', async () => {
    useAppStore.setState((state) => ({
      user: state.user
        ? {
            ...state.user,
            billing: {
              ...state.user.billing!,
              businessState: 'Karnataka',
              taxId: '29ZZZZZ0000Z1Z5',
            },
          }
        : state.user,
    }));

    mockedBookingsApi.listPayments.mockResolvedValue({
      payments: [],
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
        depositHeld: 0,
        depositRefunded: 0,
        depositBalance: 0,
      },
    });

    const snapshottedBooking: Booking = {
      id: 'snap-booking-1',
      customerName: 'Asha Rao',
      customerEmail: 'asha@example.com',
      customerTier: 'Standard',
      assetName: 'FRESH Camera Test',
      assetId: freshAsset.id,
      startDate: '23 Dec 2026',
      endDate: '23 Dec 2026',
      status: 'Ready for Pickup',
      details: '',
      total: 2950,
      subtotal: 2500,
      discount: 0,
      taxAmount: 450,
      taxRate: 18,
      taxName: 'GST',
      taxType: 'cgst_sgst',
      taxMode: 'exclusive',
      shopState: 'Kerala',
      customerState: 'Kerala',
      placeOfSupply: 'Kerala',
      deliveryType: 'Pickup',
      insuranceType: 'None',
      rentedAssets: [
        {
          id: freshAsset.id,
          name: 'FRESH Camera Test',
          sku: 'FRESH-SKU-001',
          rate: 2500,
          status: 'Available',
        },
      ],
    };

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <BookingDetailsModal booking={snapshottedBooking} currencySymbol="₹" onClose={vi.fn()} />
      </QueryClientProvider>,
    );

    const summaryBox = (await screen.findByRole('heading', { name: 'Payment Summary' }))
      .parentElement!;
    expect(within(summaryBox).getByText('Kerala (32)')).toBeInTheDocument();
    expect(within(summaryBox).getByText('CGST (9%)')).toBeInTheDocument();
    expect(within(summaryBox).getByText('SGST (9%)')).toBeInTheDocument();
    expect(within(summaryBox).queryByText('IGST (18%)')).not.toBeInTheDocument();
  });
});
