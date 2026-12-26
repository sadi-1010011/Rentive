import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import Analytics from '@/components/Analytics';
import Bookings from '@/components/Bookings';
import Customers from '@/components/Customers';
import Dashboard from '@/components/Dashboard';
import Inventory from '@/components/Inventory';
import { useAppStore } from '@/store/useAppStore';

const mockAssetsList = vi.fn();
const mockBookingsList = vi.fn();
const mockCategoriesList = vi.fn();
const mockCustomersList = vi.fn();
const mockCustomersListPaginated = vi.fn();
const mockAnalyticsReport = vi.fn();
const mockDashboardMetrics = vi.fn();
const mockUnreadCount = vi.fn();

vi.mock('@/api', () => ({
  assetsApi: {
    list: () => mockAssetsList(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  bookingsApi: {
    list: () => mockBookingsList(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    returnBooking: vi.fn(),
    listPayments: vi.fn().mockResolvedValue({ payments: [], summary: {} }),
  },
  categoriesApi: {
    list: () => mockCategoriesList(),
  },
  customersApi: {
    list: () => mockCustomersList(),
    listPaginated: (params: unknown) => mockCustomersListPaginated(params),
    create: vi.fn(),
  },
  analyticsApi: {
    getReport: (tf: string) => mockAnalyticsReport(tf),
    getDashboardMetrics: () => mockDashboardMetrics(),
  },
  notificationsApi: {
    unreadCount: () => mockUnreadCount(),
  },
}));

function makeTestClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderWithProviders(ui: ReactNode) {
  const client = makeTestClient();
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('cold-start loading, waking, error, and empty states', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAppStore.getState().setUser({
      id: 'owner-1',
      name: 'Owner',
      email: 'owner@test.com',
      businessName: 'Test Rentals',
      avatar: '',
      hasCompletedOnboarding: true,
      currency: 'INR',
    });
    mockUnreadCount.mockResolvedValue(0);
    mockCategoriesList.mockResolvedValue([]);
    mockCustomersList.mockResolvedValue([]);
  });

  it('Dashboard: pending shows skeleton (not ₹0 or welcome), slow (>5s) shows waking banner', async () => {
    vi.useFakeTimers();
    try {
      mockAssetsList.mockReturnValue(new Promise(() => {}));
      mockBookingsList.mockReturnValue(new Promise(() => {}));
      mockDashboardMetrics.mockReturnValue(new Promise(() => {}));

      renderWithProviders(<Dashboard />);

      expect(screen.queryByText('₹0')).not.toBeInTheDocument();
      expect(screen.queryByText('Welcome to Rentive!')).not.toBeInTheDocument();
      expect(screen.queryByText(/Waking up server/i)).not.toBeInTheDocument();

      await act(async () => {
        vi.advanceTimersByTime(5_100);
      });

      expect(screen.getByText(/Waking up server, retrying/i)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Dashboard: shows revenue skeleton when assets/bookings load before metrics', async () => {
    mockAssetsList.mockResolvedValue([
      {
        id: 'a1',
        name: 'Sony A7 IV',
        sku: 'CAM-1',
        daily_rate: 1500,
        status: 'Available',
        category_id: 'c1',
      },
    ]);
    mockBookingsList.mockResolvedValue([]);
    mockDashboardMetrics.mockReturnValue(new Promise(() => {}));

    renderWithProviders(<Dashboard />);

    await waitFor(() => expect(screen.getByLabelText('Loading revenue metrics')).toBeInTheDocument());
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
  });

  it('Dashboard: error shows Retry state (never Welcome to Rentive!) and retries cleanly', async () => {
    mockAssetsList.mockRejectedValueOnce(new Error('timeout'));
    mockBookingsList.mockResolvedValue([]);
    mockDashboardMetrics.mockResolvedValue({
      collections: {
        today: { current: 0, growth: '0%', positive: true },
        week: { current: 0, growth: '0%', positive: true },
        month: { current: 0, growth: '0%', positive: true },
        year: { current: 0, growth: '0%', positive: true },
      },
      receivables: 0,
      depositsHeld: 0,
      openBalancesCount: 0,
    });

    renderWithProviders(<Dashboard />);

    await waitFor(() => expect(screen.getByText('Could not load dashboard')).toBeInTheDocument());
    expect(screen.queryByText('Welcome to Rentive!')).not.toBeInTheDocument();

    mockAssetsList.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getByText('Welcome to Rentive!')).toBeInTheDocument());
  });

  it('Inventory: error shows Retry state (never No equipment found) and retries cleanly', async () => {
    mockAssetsList.mockRejectedValueOnce(new Error('network error'));
    mockBookingsList.mockResolvedValue([]);

    renderWithProviders(<Inventory />);

    await waitFor(() => expect(screen.getByText('Could not load inventory')).toBeInTheDocument());
    expect(screen.queryByText('No equipment found')).not.toBeInTheDocument();

    mockAssetsList.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getByText('No equipment found')).toBeInTheDocument());
  });

  it('Bookings: pending hides operational strip zeros; error shows Retry state (never No bookings found)', async () => {
    mockBookingsList.mockReturnValueOnce(new Promise(() => {}));
    mockAssetsList.mockResolvedValue([]);

    const { unmount } = renderWithProviders(<Bookings />);
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
    expect(screen.queryByText('No bookings found')).not.toBeInTheDocument();
    unmount();

    mockBookingsList.mockRejectedValueOnce(new Error('503'));
    renderWithProviders(<Bookings />);

    await waitFor(() => expect(screen.getByText('Could not load bookings')).toBeInTheDocument());
    expect(screen.queryByText('No bookings found')).not.toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();

    mockBookingsList.mockResolvedValueOnce([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getByText('No bookings found')).toBeInTheDocument());
  });

  it('Customers: summary strip shows skeletons while pending and dashes on error (never 0)', async () => {
    mockCustomersListPaginated.mockReturnValueOnce(new Promise(() => {}));
    mockBookingsList.mockReturnValueOnce(new Promise(() => {}));

    const { unmount } = renderWithProviders(<Customers />);
    expect(screen.queryByText('No customers yet')).not.toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    unmount();

    mockCustomersListPaginated.mockRejectedValueOnce(new Error('timeout'));
    mockBookingsList.mockResolvedValueOnce([]);

    renderWithProviders(<Customers />);

    await waitFor(() => expect(screen.getByText('Could not load customers')).toBeInTheDocument());
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('No customers yet')).not.toBeInTheDocument();

    mockCustomersListPaginated.mockResolvedValueOnce({
      data: [],
      meta: { page: 1, limit: 12, total: 0, totalPages: 1, hasMore: false },
      summary: { total: 0, vipCount: 0, verifiedCount: 0 },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getByText('No customers yet')).toBeInTheDocument());
  });

  it('Analytics: error shows Retry state (never ₹0, 0%, or 0 Days) and recovers on retry', async () => {
    mockAnalyticsReport.mockRejectedValueOnce(new Error('502'));

    renderWithProviders(<Analytics />);

    await waitFor(() => expect(screen.getByText('Could not load analytics')).toBeInTheDocument());
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText('0 Days')).not.toBeInTheDocument();

    mockAnalyticsReport.mockResolvedValueOnce({
      summary: {
        grossRevenue: '₹45,000',
        totalProfit: '₹42,000',
        totalExpenses: '₹3,000',
        ytdRevenue: '₹45,000',
        receivables: '₹5,000',
        depositsHeld: '₹10,000',
        openBalancesCount: 1,
        avgUtil: '64%',
        serviceTickets: '0 Active',
        avgRentalTerm: '3 Days',
        avgMomGrowth: '+12%',
        trends: {
          profit: { value: '+12%', positive: true },
          utilization: { value: '+4%', positive: true },
          avgRentalTerm: { value: '0%', positive: true },
        },
      },
      revenueData: [],
      categoryUtilization: [],
      paymentMethodsData: [],
      momRevenueData: [],
      topYieldingAssetsData: [],
      optimizationInsight: '',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(screen.getAllByText('₹45,000').length).toBeGreaterThanOrEqual(1));
  });
});
