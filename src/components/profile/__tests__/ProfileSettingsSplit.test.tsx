import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Profile from '@/components/Profile';
import Settings from '@/components/Settings';
import { ROUTES } from '@/constants';
import { useAppStore } from '@/store/useAppStore';

vi.mock('@/api', () => ({
  profileApi: {
    updateProfile: vi.fn().mockResolvedValue({ data: { message: 'ok' } }),
    exportData: vi.fn(),
    deleteAccount: vi.fn(),
  },
  billingApi: {
    getSubscription: vi.fn().mockResolvedValue({
      plan: 'trial',
      status: 'trialing',
      trialEndsAt: null,
      currentPeriodEnd: null,
      paymentsConfigured: false,
      plans: {},
    }),
  },
}));

describe('Profile & Settings separation', () => {
  beforeEach(() => {
    useAppStore.getState().setUser({
      id: 'user-123456',
      name: 'Alice Operator',
      email: 'alice@example.com',
      phone: '+91 9876543210',
      businessName: 'Alice Rentals',
      currency: 'INR',
      timezone: 'IST',
      avatar: '',
      hasCompletedOnboarding: true,
      isDemo: false,
      notifications: {
        smsAlerts: true,
        emailAlerts: true,
        lowInventory: true,
        weeklyReports: false,
      },
    });
  });

  it('Profile shows operator identity and Settings shortcuts without inline settings sections', () => {
    render(
      <MemoryRouter initialEntries={[ROUTES.PROFILE]}>
        <Routes>
          <Route path={ROUTES.PROFILE} element={<Profile />} />
          <Route path={ROUTES.SETTINGS} element={<Settings />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.getByText('Store Operator Information')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Workspace Settings/i })).toBeInTheDocument();
    expect(screen.getByText('General & Appearance')).toBeInTheDocument();
    expect(screen.getByText('Billing & Tax')).toBeInTheDocument();
    expect(screen.getByText('Security & Data')).toBeInTheDocument();

    expect(screen.queryByText('Theme Mode')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Currency Module')).not.toBeInTheDocument();
    expect(screen.queryByText('Dispatch Notification Alerts')).not.toBeInTheDocument();
    expect(screen.queryByText('Delete Account & Data')).not.toBeInTheDocument();
  });

  it('Settings opens on General by default and switches between Notifications and Security tabs', async () => {
    render(
      <MemoryRouter initialEntries={[ROUTES.SETTINGS]}>
        <Routes>
          <Route path={ROUTES.SETTINGS} element={<Settings />} />
          <Route path={ROUTES.PROFILE} element={<Profile />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Theme Mode')).toBeInTheDocument();
    expect(screen.getByLabelText('Currency Module')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Notifications' }));
    expect(await screen.findByText('Dispatch Notification Alerts')).toBeInTheDocument();
    expect(screen.getByText('SMS Handover Reminders')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Security & Data' }));
    expect(await screen.findByText('Export Workspace Data')).toBeInTheDocument();
    expect(screen.getByText('Delete Account & Data')).toBeInTheDocument();
  });

  it('Settings honours ?tab=security deep links', () => {
    render(
      <MemoryRouter initialEntries={[`${ROUTES.SETTINGS}?tab=security`]}>
        <Routes>
          <Route path={ROUTES.SETTINGS} element={<Settings />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('tab', { name: 'Security & Data' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByText('Security & Password')).toBeInTheDocument();
    expect(screen.getByText('Export Workspace Data')).toBeInTheDocument();
  });
});
