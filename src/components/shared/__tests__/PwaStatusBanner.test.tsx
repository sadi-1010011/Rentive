import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PwaStatusBanner } from '@/components/shared/PwaStatusBanner';

function fireBeforeInstallPrompt() {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome: 'dismissed' });
  act(() => {
    window.dispatchEvent(event);
  });
}

describe('PwaStatusBanner', () => {
  const originalOnLine = navigator.onLine;

  beforeEach(() => {
    window.sessionStorage.clear();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { value: originalOnLine, configurable: true });
  });

  it('hides the install prompt card when installPlacement is "hidden"', () => {
    render(<PwaStatusBanner installPlacement="hidden" />);
    fireBeforeInstallPrompt();
    expect(screen.queryByText('Install Rentive App')).not.toBeInTheDocument();
  });

  it('still shows the offline banner even when installPlacement is "hidden"', () => {
    render(<PwaStatusBanner installPlacement="hidden" />);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/You're offline/i)).toBeInTheDocument();
  });

  it('hides the install card on mobile when installPlacement is "desktop-only"', () => {
    render(<PwaStatusBanner installPlacement="desktop-only" />);
    fireBeforeInstallPrompt();
    const card = screen.getByText('Install Rentive App').closest('div.fixed');
    expect(card).toHaveClass('hidden', 'md:flex');
  });

  it('shows the install card on both mobile and desktop when installPlacement is "workspace"', () => {
    render(<PwaStatusBanner installPlacement="workspace" />);
    fireBeforeInstallPrompt();
    const card = screen.getByText('Install Rentive App').closest('div.fixed');
    expect(card).toHaveClass('flex');
    expect(card).not.toHaveClass('hidden');
  });
});
