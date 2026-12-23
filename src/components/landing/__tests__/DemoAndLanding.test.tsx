import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { DemoBanner } from '@/components/shared/DemoBanner';
import { AccountSecurityCard } from '@/components/profile/AccountSecurityCard';
import { HeroSection } from '../HeroSection';
import { FinalCtaSection } from '../FinalCtaSection';
import {
  DEMO_READ_ONLY_MESSAGE,
  DEMO_SESSION_STORAGE_KEY,
  clearDemoSession,
  getValidDemoToken,
  isDemoSessionActive,
  saveDemoSession,
  subscribeDemoSession,
} from '@/lib/demoSession';
import { uploadTenantFile } from '@/lib/storage';
import { useAppStore } from '@/store/useAppStore';

describe('demoSession (sessionStorage lifecycle)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    clearDemoSession();
  });

  it('stores valid rnt_demo.* tokens in sessionStorage and notifies subscribers on clear', () => {
    const events: Array<string | null> = [];
    const unsubscribe = subscribeDemoSession((session) => {
      events.push(session?.token ?? null);
    });

    const token = 'rnt_demo.abc123.sig456';
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    saveDemoSession({ token, expiresAt });

    expect(isDemoSessionActive()).toBe(true);
    expect(getValidDemoToken()).toBe(token);
    expect(events).toEqual([token]);

    clearDemoSession();
    expect(isDemoSessionActive()).toBe(false);
    expect(getValidDemoToken()).toBeNull();
    expect(events).toEqual([token, null]);
    unsubscribe();
  });

  it('rejects and clears expired or non-prefixed tokens', () => {
    window.sessionStorage.setItem(
      DEMO_SESSION_STORAGE_KEY,
      JSON.stringify({
        token: 'rnt_demo.expired.sig',
        expiresAt: new Date(Date.now() - 1_000).toISOString(),
      }),
    );
    expect(getValidDemoToken()).toBeNull();
    expect(window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY)).toBeNull();

    window.sessionStorage.setItem(
      DEMO_SESSION_STORAGE_KEY,
      JSON.stringify({
        token: 'eyJhbGciOiJIUzI1NiJ9.fake.jwt',
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    );
    expect(getValidDemoToken()).toBeNull();
    expect(window.sessionStorage.getItem(DEMO_SESSION_STORAGE_KEY)).toBeNull();
  });
});

describe('DemoBanner', () => {
  it('shows read-only banner with Create Free Account and NO Reset Data button', async () => {
    const user = userEvent.setup();
    const onCreateAccount = vi.fn();

    render(<DemoBanner onCreateAccount={onCreateAccount} />);

    expect(screen.getByText('Demo Workspace · Sample camera-rental data')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reset/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Create Free Account/i }));
    expect(onCreateAccount).toHaveBeenCalledTimes(1);
  });
});

describe('Landing honesty & demo CTAs', () => {
  it('shows web-first claim and Try Live Demo when logged out', async () => {
    const user = userEvent.setup();
    const onTryDemo = vi.fn();

    render(
      <MemoryRouter>
        <HeroSection isAuthenticated={false} onTryDemo={onTryDemo} />
        <FinalCtaSection isAuthenticated={false} onTryDemo={onTryDemo} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Works on Web · Mobile Apps Coming Soon')).toBeInTheDocument();
    expect(screen.queryByText(/Get iOS & Android App/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Download Apps/i)).not.toBeInTheDocument();

    const demoButtons = screen.getAllByRole('button', { name: /Try Live Demo/i });
    expect(demoButtons).toHaveLength(2);
    await user.click(demoButtons[0]);
    expect(onTryDemo).toHaveBeenCalledTimes(1);
  });

  it('shows Open Dashboard and hides Try Live Demo for authenticated users', () => {
    const onTryDemo = vi.fn();

    render(
      <MemoryRouter>
        <HeroSection isAuthenticated={true} onTryDemo={onTryDemo} />
        <FinalCtaSection isAuthenticated={true} onTryDemo={onTryDemo} />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('link', { name: /Open Dashboard/i })).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /Try Live Demo/i })).not.toBeInTheDocument();
  });
});

describe('Demo read-only guards in frontend', () => {
  beforeEach(() => {
    useAppStore.setState({ user: null });
    clearDemoSession();
  });

  afterEach(() => {
    useAppStore.setState({ user: null });
    clearDemoSession();
  });

  it('hides password change and Delete Account controls for demo user', () => {
    useAppStore.setState({
      user: {
        id: 'demo-id',
        name: 'Aarav Nair (Demo)',
        email: '',
        businessName: 'ShutterCraft Rentals (Demo)',
        avatar: '',
        hasCompletedOnboarding: true,
        isDemo: true,
      },
    });

    render(<AccountSecurityCard />);

    expect(screen.getByText('Security Settings Disabled in Demo')).toBeInTheDocument();
    expect(screen.getByText(DEMO_READ_ONLY_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete Account/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Update Password/i })).not.toBeInTheDocument();
  });

  it('blocks direct Supabase Storage upload in demo mode with the friendly read-only message', async () => {
    saveDemoSession({
      token: 'rnt_demo.abc.def',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });
    const file = new File(['hello'], 'camera.png', { type: 'image/png' });

    await expect(uploadTenantFile('assets', file)).rejects.toThrow(DEMO_READ_ONLY_MESSAGE);
  });
});
