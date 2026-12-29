import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import Bookings from '@/components/Bookings';
import { CustomerStep } from '@/components/bookings/BookingWizard/CustomerStep';
import { CustomerRegistrationForm } from '@/components/bookings/CustomerRegistrationForm';
import { QuickActionsGrid } from '@/components/dashboard/QuickActionsGrid';
import { toast } from '@/hooks/useToast';
import {
  DEMO_READ_ONLY_MESSAGE,
  clearDemoSession,
  saveDemoSession,
} from '@/lib/demoSession';
import { isValidPrivateDocumentPath } from '@/lib/storage';
import { useAppStore } from '@/store/useAppStore';
import type { Customer } from '@/types';

vi.mock('@/api', () => ({
  bookingsApi: {
    list: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    returnBooking: vi.fn(),
    listPayments: vi.fn().mockResolvedValue({ payments: [], summary: {} }),
    ensureShareToken: vi.fn(),
  },
  customersApi: {
    list: vi.fn().mockResolvedValue([
      { id: 'cust-1', name: 'Most Recent Customer', email: 'recent@example.com', tier: 'Standard' },
      { id: 'cust-2', name: 'Explicit Customer', email: 'explicit@example.com', tier: 'Premium' },
    ]),
    create: vi.fn(),
  },
  categoriesApi: {
    list: vi.fn().mockResolvedValue([]),
  },
  assetsApi: {
    list: vi.fn().mockResolvedValue([
      {
        id: 'asset-1',
        name: 'Sony FX3',
        category_id: null,
        sku: 'CAM-FX3',
        image_url: '/default-asset.svg',
        daily_rate: 2500,
        replacement_value: 300000,
        health_score: 100,
        status: 'Available',
      },
    ]),
  },
}));

const sampleCustomers: Customer[] = [
  { id: 'cust-1', name: 'Most Recent Customer', email: 'recent@example.com', phone: '9000000001', tier: 'Standard' },
  { id: 'cust-2', name: 'Explicit Customer', email: 'explicit@example.com', phone: '9000000002', tier: 'Premium' },
];

function renderWithProviders(ui: React.ReactElement, initialEntry = '/bookings') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('T27-04 fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearDemoSession();
    useAppStore.setState({
      user: {
        id: 'owner-1',
        name: 'Owner',
        email: 'owner@example.com',
        businessName: 'Test Shop',
        avatar: '',
        hasCompletedOnboarding: true,
        currency: 'INR',
        isDemo: false,
      },
    });
  });

  afterEach(() => {
    clearDemoSession();
  });

  it('CustomerStep disables Continue until a customer is explicitly selected', () => {
    const onSelect = vi.fn();
    const onContinue = vi.fn();

    const { rerender } = render(
      <CustomerStep
        customers={sampleCustomers}
        selectedCustomer={null}
        showMobilePortal={false}
        onSelectCustomer={onSelect}
        onOpenNewCustomer={vi.fn()}
        onContinue={onContinue}
      />,
    );

    const continueButtons = screen.getAllByRole('button', { name: /Continue/i });
    expect(continueButtons.every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
    expect(screen.getByText('Choose a customer to continue')).toBeInTheDocument();

    rerender(
      <CustomerStep
        customers={sampleCustomers}
        selectedCustomer={sampleCustomers[1]}
        showMobilePortal={false}
        onSelectCustomer={onSelect}
        onOpenNewCustomer={vi.fn()}
        onContinue={onContinue}
      />,
    );

    expect(
      screen.getAllByRole('button', { name: /Continue/i }).every((b) => !(b as HTMLButtonElement).disabled),
    ).toBe(true);
    expect(screen.getAllByText('Explicit Customer').length).toBeGreaterThanOrEqual(2);
  });

  it('Bookings wizard starts with NO customer selected on normal New Booking open, and preselects only when customerId is explicit', async () => {
    const { unmount } = renderWithProviders(<Bookings />, '/bookings');

    // Wait for customers query and click New Booking
    await screen.findByRole('button', { name: 'New Booking' });
    fireEvent.click(screen.getByRole('button', { name: 'New Booking' }));

    await screen.findByText('Most Recent Customer');
    expect(screen.getByText('Choose a customer to continue')).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /Continue/i }).every((b) => (b as HTMLButtonElement).disabled),
    ).toBe(true);
    unmount();

    // Explicit customer context (?customerId=cust-2) preselects ONLY cust-2
    renderWithProviders(<Bookings />, '/bookings?openWizard=true&customerId=cust-2');
    await screen.findByText('Explicit Customer');
    expect(
      screen.getAllByRole('button', { name: /Continue/i }).every((b) => !(b as HTMLButtonElement).disabled),
    ).toBe(true);
  });

  it('blocks New Booking at entry in demo mode (both button click, URL openWizard, and dashboard quick action)', async () => {
    const toastSpy = vi.spyOn(toast, 'info').mockImplementation(() => 't-1');
    saveDemoSession({
      token: 'rnt_demo.abc.def',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    useAppStore.setState((s) => ({
      user: s.user ? { ...s.user, isDemo: true } : s.user,
    }));

    const { unmount } = renderWithProviders(<Bookings />, '/bookings?openWizard=true');
    await screen.findByRole('button', { name: 'New Booking' });
    expect(screen.queryByText('Choose a customer to continue')).not.toBeInTheDocument();
    expect(toastSpy).toHaveBeenCalledWith(DEMO_READ_ONLY_MESSAGE);

    fireEvent.click(screen.getByRole('button', { name: 'New Booking' }));
    expect(screen.queryByText('Choose a customer to continue')).not.toBeInTheDocument();
    expect(toastSpy).toHaveBeenCalledTimes(2);
    unmount();

    renderWithProviders(<QuickActionsGrid onOpenQRScanner={vi.fn()} />, '/dashboard');
    fireEvent.click(screen.getByRole('button', { name: 'Add Booking' }));
    expect(toastSpy).toHaveBeenCalledTimes(3);
    toastSpy.mockRestore();
  });

  it('rejects external URLs and allows only tenant-scoped private uploaded file paths', () => {
    expect(isValidPrivateDocumentPath('https://example.com/id.jpg')).toBe(false);
    expect(isValidPrivateDocumentPath('http://example.com/id.pdf')).toBe(false);
    expect(isValidPrivateDocumentPath('data:image/png;base64,AAAA')).toBe(false);
    expect(isValidPrivateDocumentPath('javascript:alert(1)')).toBe(false);
    expect(isValidPrivateDocumentPath('tenant-1/../other/id.pdf')).toBe(false);
    expect(isValidPrivateDocumentPath('tenant-1/1700000000-script.exe')).toBe(false);
    expect(isValidPrivateDocumentPath('tenant-1/1700000000-aadhaar.pdf')).toBe(true);
    expect(isValidPrivateDocumentPath('tenant-1/1700000000-id.jpg')).toBe(true);

    // Registration form has NO paste-URL text input for private ID
    render(
      <MemoryRouter>
        <CustomerRegistrationForm
          isSubmitting={false}
          onCancel={vi.fn()}
          onSubmitPayload={vi.fn()}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Optional Verification Details/i }));
    expect(screen.queryByPlaceholderText(/paste URL/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload ID File/i })).toBeInTheDocument();
  });
});
