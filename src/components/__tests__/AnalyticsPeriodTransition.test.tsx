import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Analytics from '@/components/Analytics';
import { queryClient, resetWorkspaceCache } from '@/lib/queryClient';
import { useAppStore } from '@/store/useAppStore';
import type { AnalyticsReportDto } from '@/types/api';

const mockGetReport = vi.fn<(timeframe: '7d' | '30d' | 'ytd') => Promise<AnalyticsReportDto>>();

vi.mock('@/api', () => ({
  analyticsApi: {
    getReport: (tf: '7d' | '30d' | 'ytd') => mockGetReport(tf),
    getDashboardMetrics: vi.fn(),
  },
}));

function makeReport(grossRevenue: string): AnalyticsReportDto {
  return {
    summary: {
      grossRevenue,
      totalProfit: grossRevenue,
      totalExpenses: '₹0',
      ytdRevenue: `YTD ${grossRevenue}`,
      receivables: '₹0',
      depositsHeld: '₹0',
      openBalancesCount: 0,
      avgUtil: '50%',
      serviceTickets: '0 Active',
      avgRentalTerm: '2 Days',
      avgMomGrowth: '+5%',
      trends: {
        profit: { value: '+5%', positive: true },
        utilization: { value: '+2%', positive: true },
        avgRentalTerm: { value: 'Stable', positive: true },
      },
    },
    revenueData: [{ month: 'Dec', value: 50000 }],
    categoryUtilization: [{ name: 'Cameras', percentage: 60, color: '' }],
    paymentMethodsData: [{ method: 'UPI', amount: grossRevenue, percentage: 100, color: '' }],
    momRevenueData: [{ month: 'Dec', revenue: 50000 }],
    topYieldingAssetsData: [],
    optimizationInsight: 'Focus: Cameras lead utilization.',
  };
}

describe('Analytics smooth period transitions', () => {
  beforeEach(() => {
    queryClient.clear();
    mockGetReport.mockReset();
    useAppStore.getState().setUser({
      id: 'user-a',
      name: 'Alice',
      email: 'alice@test.com',
      businessName: 'Alice Rentals',
      avatar: '',
      hasCompletedOnboarding: true,
      currency: 'INR',
      isDemo: false,
    });
  });

  afterEach(() => {
    queryClient.clear();
    useAppStore.getState().setUser(null);
  });

  it('keeps header controls and previous period content visible while switching timeframes in same scope', async () => {
    mockGetReport.mockResolvedValueOnce(makeReport('₹50,000'));

    let resolve7d!: (val: AnalyticsReportDto) => void;
    mockGetReport.mockReturnValueOnce(
      new Promise<AnalyticsReportDto>((res) => {
        resolve7d = res;
      }),
    );

    render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <Analytics />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    // Controls are visible even during initial cold load
    expect(screen.getByLabelText('Analytics timeframe')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export Reports/i })).toBeDisabled();
    expect(screen.getByRole('status', { name: 'Loading analytics' })).toBeInTheDocument();

    await waitFor(() => expect(screen.getAllByText('₹50,000').length).toBeGreaterThan(0));
    expect(screen.getByRole('button', { name: /Export Reports/i })).toBeEnabled();

    // Switch timeframe 30d -> 7d
    fireEvent.change(screen.getByLabelText('Analytics timeframe'), { target: { value: '7d' } });

    // Controls stay mounted and previous content stays rendered (dimmed, aria-busy="true"), NO full skeleton flash
    expect(screen.getByLabelText('Analytics timeframe')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export Reports/i })).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Loading analytics' })).not.toBeInTheDocument();
    expect(screen.getAllByText('₹50,000').length).toBeGreaterThan(0);
    await waitFor(() => {
      expect(screen.getByLabelText('Updating timeframe')).toBeInTheDocument();
    });

    resolve7d(makeReport('₹12,000'));
    await waitFor(() => expect(screen.getAllByText('₹12,000').length).toBeGreaterThan(0));
    expect(screen.queryByLabelText('Updating timeframe')).not.toBeInTheDocument();
  });

  it('never leaks Account A analytics into Account B after workspace reset', async () => {
    mockGetReport.mockResolvedValueOnce(makeReport('₹88,000'));

    const { rerender } = render(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <Analytics />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getAllByText('₹88,000').length).toBeGreaterThan(0));

    let resolveB!: (val: AnalyticsReportDto) => void;
    mockGetReport.mockReturnValueOnce(
      new Promise<AnalyticsReportDto>((res) => {
        resolveB = res;
      }),
    );

    resetWorkspaceCache();
    useAppStore.getState().setUser({
      id: 'user-b',
      name: 'Bob',
      email: 'bob@test.com',
      businessName: 'Bob Rentals',
      avatar: '',
      hasCompletedOnboarding: true,
      currency: 'INR',
      isDemo: false,
    });

    rerender(
      <MemoryRouter>
        <QueryClientProvider client={queryClient}>
          <Analytics />
        </QueryClientProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText('₹88,000')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading analytics' })).toBeInTheDocument();

    resolveB(makeReport('₹9,500'));
    await waitFor(() => expect(screen.getAllByText('₹9,500').length).toBeGreaterThan(0));
  });
});
