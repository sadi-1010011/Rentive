import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, CanceledError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  getWorkspaceScope,
  keepPreviousDataWithinScope,
  queryKeys,
  scopeQueryKey,
  useAnalyticsReportQuery,
} from '@/hooks/queries';
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap';
import { RouteSkeleton } from '@/components/shared/RouteSkeleton';
import { abortInFlightSessionRequests, getSessionEpoch } from '@/lib/api';
import {
  DEMO_SESSION_STORAGE_KEY,
  clearDemoSession,
  getDemoSession,
  saveDemoSession,
} from '@/lib/demoSession';
import { isTransientError, queryClient, resetWorkspaceCache } from '@/lib/queryClient';
import { useAppStore } from '@/store/useAppStore';
import type { AnalyticsReportDto } from '@/types/api';

const mockGetReport = vi.fn<(timeframe: '7d' | '30d' | 'ytd') => Promise<AnalyticsReportDto>>();
const mockHydrateFromDemoToken = vi.fn();
const mockHydrateFromSession = vi.fn();
const mockGetSession = vi.fn();
let authStateCallback: ((event: string, session: unknown) => void) | null = null;
const mockOnAuthStateChange = vi.fn((cb: (event: string, session: unknown) => void) => {
  authStateCallback = cb;
  return { data: { subscription: { unsubscribe: vi.fn() } } };
});
const mockSignOut = vi.fn();

vi.mock('@/api', () => ({
  analyticsApi: {
    getReport: (tf: '7d' | '30d' | 'ytd') => mockGetReport(tf),
    getDashboardMetrics: vi.fn(),
  },
  profileApi: {
    hydrateFromDemoToken: (opts?: unknown) => mockHydrateFromDemoToken(opts),
    hydrateFromSession: (session: unknown) => mockHydrateFromSession(session),
  },
}));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => mockGetSession(),
      onAuthStateChange: (cb: (event: string, session: unknown) => void) =>
        mockOnAuthStateChange(cb),
      signOut: () => mockSignOut(),
    },
  },
}));

function makeReport(grossRevenue: string): AnalyticsReportDto {
  return {
    summary: {
      grossRevenue,
      totalProfit: grossRevenue,
      totalExpenses: '₹0',
      ytdRevenue: grossRevenue,
      receivables: '₹0',
      depositsHeld: '₹0',
      openBalancesCount: 0,
      avgUtil: '50%',
      serviceTickets: '0 Active',
      avgRentalTerm: '2 Days',
      avgMomGrowth: '+0%',
      trends: {
        profit: { value: '+0%', positive: true },
        utilization: { value: '+0%', positive: true },
        avgRentalTerm: { value: '0%', positive: true },
      },
    },
    revenueData: [],
    categoryUtilization: [],
    paymentMethodsData: [],
    momRevenueData: [],
    topYieldingAssetsData: [],
    optimizationInsight: '',
  };
}

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function AnalyticsProbe() {
  const { data, isLoading } = useAnalyticsReportQuery('30d');
  if (isLoading) return <div>loading</div>;
  return <div>{data?.summary?.grossRevenue}</div>;
}

describe('workspace cache isolation, request abort & route skeletons', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    queryClient.clear();
    useAppStore.getState().setUser(null);
    authStateCallback = null;
    mockGetReport.mockReset();
    mockHydrateFromDemoToken.mockReset();
    mockHydrateFromSession.mockReset();
    mockGetSession.mockReset().mockResolvedValue({ data: { session: null } });
    mockOnAuthStateChange.mockClear();
    mockSignOut.mockReset().mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
    clearDemoSession();
    queryClient.clear();
    useAppStore.getState().setUser(null);
  });

  it('scopes query keys by workspace while preserving prefix invalidation', async () => {
    expect(getWorkspaceScope(null)).toBe('anon');
    expect(getWorkspaceScope({ id: 'd1', isDemo: true })).toBe('demo:d1');
    expect(getWorkspaceScope({ id: 'u1', isDemo: false })).toBe('user:u1');

    const demoKey = scopeQueryKey(queryKeys.analytics('30d'), 'demo:d1');
    const realKey = scopeQueryKey(queryKeys.analytics('30d'), 'user:u1');
    expect(demoKey).not.toEqual(realKey);

    queryClient.setQueryData(demoKey, makeReport('₹1,23,456'));
    queryClient.setQueryData(realKey, makeReport('₹4,000'));

    await queryClient.invalidateQueries({ queryKey: queryKeys.analyticsAll });
    expect(queryClient.getQueryState(demoKey)?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(realKey)?.isInvalidated).toBe(true);
  });

  it('keepPreviousDataWithinScope reuses data only within the exact same scope', () => {
    const keepForUserA = keepPreviousDataWithinScope<string>('user:a');
    expect(keepForUserA('prev', { queryKey: ['bookings', { scope: 'user:a' }] })).toBe('prev');
    expect(keepForUserA('prev', { queryKey: ['bookings', { scope: 'demo:d1' }] })).toBeUndefined();
    expect(keepForUserA('prev', { queryKey: ['bookings', { scope: 'user:b' }] })).toBeUndefined();
    expect(keepForUserA('prev', undefined)).toBeUndefined();
  });

  it('never retries mutations and never retries cancelled/aborted requests', () => {
    expect(queryClient.getDefaultOptions().mutations?.retry).toBe(false);
    expect(isTransientError(new CanceledError('Session scope changed'))).toBe(false);
    expect(isTransientError(new AxiosError('canceled', 'ERR_CANCELED'))).toBe(false);
    expect(isTransientError(new AxiosError('timeout', 'ECONNABORTED'))).toBe(true);
  });

  it('resetWorkspaceCache increments session epoch and clears all cached data', () => {
    const beforeEpoch = getSessionEpoch();
    const key = scopeQueryKey(queryKeys.analytics('30d'), 'demo:d1');
    queryClient.setQueryData(key, makeReport('₹9,99,999'));
    expect(queryClient.getQueryData(key)).toBeDefined();

    resetWorkspaceCache();

    expect(getSessionEpoch()).toBeGreaterThan(beforeEpoch);
    expect(queryClient.getQueryData(key)).toBeUndefined();
    expect(abortInFlightSessionRequests()).toBeGreaterThan(beforeEpoch + 1);
  });

  it('never shows demo analytics inside signed-in account after exiting demo', async () => {
    useAppStore.getState().setUser({
      id: 'demo-id',
      name: 'Demo User',
      email: '',
      businessName: 'Demo Biz',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: true,
    });
    mockGetReport.mockResolvedValueOnce(makeReport('₹8,88,888'));

    const { rerender } = render(<AnalyticsProbe />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('₹8,88,888')).toBeInTheDocument());

    let resolveReal!: (val: AnalyticsReportDto) => void;
    mockGetReport.mockReturnValueOnce(
      new Promise<AnalyticsReportDto>((res) => {
        resolveReal = res;
      }),
    );

    resetWorkspaceCache();
    useAppStore.getState().setUser({
      id: 'real-id',
      name: 'Real Owner',
      email: 'owner@test.com',
      businessName: 'Real Biz',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: false,
    });

    rerender(<AnalyticsProbe />);

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(screen.queryByText('₹8,88,888')).not.toBeInTheDocument();

    resolveReal(makeReport('₹12,500'));
    await waitFor(() => expect(screen.getByText('₹12,500')).toBeInTheDocument());
  });

  it('synchronously clears Account A user/cache on SIGNED_IN switch to Account B', async () => {
    const accountA = {
      id: 'user-a',
      name: 'Alice Rental',
      email: 'alice@test.com',
      businessName: 'Alice Studio',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: false,
    };
    const accountB = {
      id: 'user-b',
      name: 'Bob Rental',
      email: 'bob@test.com',
      businessName: 'Bob Gear',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: false,
    };

    mockGetSession.mockResolvedValueOnce({
      data: { session: { user: { id: 'user-a', email: 'alice@test.com' } } },
    });
    mockHydrateFromSession.mockResolvedValueOnce(accountA);

    function AuthSwitchProbe() {
      const { user, isAuthenticated } = useAuthBootstrap();
      return (
        <div>
          <span data-testid="auth">{isAuthenticated === null ? 'loading' : String(isAuthenticated)}</span>
          <span data-testid="biz">{user?.businessName || 'none'}</span>
        </div>
      );
    }

    render(<AuthSwitchProbe />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByTestId('biz')).toHaveTextContent('Alice Studio'));

    const keyA = scopeQueryKey(queryKeys.analytics('30d'), 'user:user-a');
    queryClient.setQueryData(keyA, makeReport('₹7,77,777'));

    let resolveB!: (u: typeof accountB) => void;
    mockHydrateFromSession.mockReturnValueOnce(
      new Promise<typeof accountB>((res) => {
        resolveB = res;
      }),
    );

    const epochBeforeSwitch = getSessionEpoch();
    act(() => {
      authStateCallback?.('SIGNED_IN', { user: { id: 'user-b', email: 'bob@test.com' } });
    });

    // Immediately after SIGNED_IN (before Bob's profile finishes), Alice & cache MUST be gone!
    expect(screen.getByTestId('auth')).toHaveTextContent('loading');
    expect(screen.getByTestId('biz')).toHaveTextContent('none');
    expect(queryClient.getQueryData(keyA)).toBeUndefined();
    expect(getSessionEpoch()).toBeGreaterThan(epochBeforeSwitch);

    act(() => {
      resolveB(accountB);
    });
    await waitFor(() => expect(screen.getByTestId('biz')).toHaveTextContent('Bob Gear'));
    expect(screen.getByTestId('auth')).toHaveTextContent('true');
  });

  it('does not self-cancel in-flight hydration when beginAuthTransition fires right after SIGNED_IN', async () => {
    const userR = {
      id: 'user-r',
      name: 'Ravi Rental',
      email: 'ravi@test.com',
      businessName: 'Ravi Events',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: false,
    };
    const sessionR = { user: { id: 'user-r', email: 'ravi@test.com' } } as Session;

    let resolveR!: (u: typeof userR) => void;
    mockHydrateFromSession.mockReturnValueOnce(
      new Promise<typeof userR>((res) => {
        resolveR = res;
      }),
    );

    let capturedBeginAuthTransition!: (session?: Session) => void;
    function LoginRaceProbe() {
      const { user, isAuthenticated, beginAuthTransition } = useAuthBootstrap();
      capturedBeginAuthTransition = beginAuthTransition;
      return (
        <div>
          <span data-testid="auth">{isAuthenticated === null ? 'loading' : String(isAuthenticated)}</span>
          <span data-testid="biz">{user?.businessName || 'none'}</span>
        </div>
      );
    }

    render(<LoginRaceProbe />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('false'));

    act(() => {
      authStateCallback?.('SIGNED_IN', sessionR);
    });
    const epochAfterSignedIn = getSessionEpoch();
    expect(mockHydrateFromSession).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('auth')).toHaveTextContent('loading');

    // Simulate Auth.tsx resolving signInWithPassword() and calling onLogin(data.session)
    // one microtask after onAuthStateChange('SIGNED_IN') already started hydration.
    act(() => {
      capturedBeginAuthTransition(sessionR);
    });

    // Must NOT wipe cache a second time or kick off/cancel hydration.
    expect(getSessionEpoch()).toBe(epochAfterSignedIn);
    expect(mockHydrateFromSession).toHaveBeenCalledTimes(1);

    act(() => {
      resolveR(userR);
    });
    await waitFor(() => expect(screen.getByTestId('auth')).toHaveTextContent('true'));
    expect(screen.getByTestId('biz')).toHaveTextContent('Ravi Events');
  });

  it('does not clear demo session until hydrateFromDemoToken retries are exhausted', async () => {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    saveDemoSession({ token: 'rnt_demo.abc.def', expiresAt });

    mockHydrateFromDemoToken.mockImplementationOnce(async () => ({
      id: 'demo-1',
      name: 'Demo User',
      email: '',
      businessName: 'Demo Biz',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: true,
    }));

    function AuthProbe() {
      const { isAuthenticated } = useAuthBootstrap();
      return <div>{isAuthenticated === null ? 'checking' : String(isAuthenticated)}</div>;
    }

    render(<AuthProbe />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('true')).toBeInTheDocument());
    expect(getDemoSession()).not.toBeNull();
    expect(window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY)).not.toBeNull();
  });

  it('clears demo session and sets unauthenticated once hydrateFromDemoToken exhausts retries', async () => {
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    saveDemoSession({ token: 'rnt_demo.abc.def', expiresAt });
    mockHydrateFromDemoToken.mockRejectedValueOnce(new AxiosError('timeout', 'ECONNABORTED'));

    function AuthProbe() {
      const { isAuthenticated } = useAuthBootstrap();
      return <div>{isAuthenticated === null ? 'checking' : String(isAuthenticated)}</div>;
    }

    render(<AuthProbe />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getByText('false')).toBeInTheDocument());
    expect(getDemoSession()).toBeNull();
  });

  it('RouteSkeleton shows skeleton immediately and ServerWakeBanner after ~5s', () => {
    vi.useFakeTimers();
    render(<RouteSkeleton pathname="/bookings" />);

    expect(screen.getByRole('status', { name: 'Loading page' })).toBeInTheDocument();
    expect(screen.queryByText(/Waking up server/i)).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5_100);
    });
    expect(screen.getByText(/Waking up server/i)).toBeInTheDocument();
  });
});
