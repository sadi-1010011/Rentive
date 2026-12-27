import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PricingSection } from '@/components/landing/PricingSection';
import { STORAGE_KEYS } from '@/constants';
import { getStoredBillingCycle, setStoredBillingCycle } from '@/lib/billingPreference';

describe('Billing cycle persistence & GST-inclusive prices', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('defaults to annual and persists monthly/annual across reads', () => {
    expect(getStoredBillingCycle()).toBe('annual');
    setStoredBillingCycle('monthly');
    expect(window.localStorage.getItem(STORAGE_KEYS.BILLING_CYCLE)).toBe('monthly');
    expect(getStoredBillingCycle()).toBe('monthly');

    window.localStorage.setItem(STORAGE_KEYS.BILLING_CYCLE, 'invalid');
    expect(getStoredBillingCycle()).toBe('annual');
  });

  it('PricingSection remembers Monthly selection across remount with exact GST-inclusive INR prices', () => {
    const first = render(
      <MemoryRouter>
        <PricingSection />
      </MemoryRouter>,
    );

    // Annual defaults: ₹799 / ₹1,999 / ₹3,999
    expect(screen.getByText('₹799')).toBeInTheDocument();
    expect(screen.getByText('₹1,999')).toBeInTheDocument();
    expect(screen.getByText('₹3,999')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Monthly' }));
    expect(screen.getByText('₹999')).toBeInTheDocument();
    expect(screen.getByText('₹2,499')).toBeInTheDocument();
    expect(screen.getByText('₹4,999')).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEYS.BILLING_CYCLE)).toBe('monthly');

    first.unmount();

    // Simulate reload / navigating back
    render(
      <MemoryRouter>
        <PricingSection />
      </MemoryRouter>,
    );

    expect(screen.getByText('₹999')).toBeInTheDocument();
    expect(screen.getByText('₹2,499')).toBeInTheDocument();
    expect(screen.getByText('₹4,999')).toBeInTheDocument();
  });
});
