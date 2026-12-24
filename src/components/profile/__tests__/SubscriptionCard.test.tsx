import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SubscriptionCard } from '../SubscriptionCard';
import { billingApi, type BillingSubscriptionResponse } from '@/api';
import { toast } from '@/hooks/useToast';
import { useAppStore } from '@/store/useAppStore';

const PLANS: BillingSubscriptionResponse['plans'] = {
  starter: { name: 'Starter', assetLimit: 150, monthlyInr: 999, annualTotalInr: 799 * 12 },
  growth: { name: 'Growth', assetLimit: 1000, monthlyInr: 2499, annualTotalInr: 1999 * 12 },
  business: { name: 'Business', assetLimit: null, monthlyInr: 4999, annualTotalInr: 3999 * 12 },
};

function makeSubscriptionResponse(
  subOverrides: Partial<BillingSubscriptionResponse['subscription']> = {},
  assetLimit: number | null = null,
): BillingSubscriptionResponse {
  return {
    subscription: {
      id: 'sub_1',
      plan_id: 'trial',
      billing_cycle: 'monthly',
      status: 'trialing',
      trial_ends_at: '2027-01-04T19:42:24.372Z',
      current_period_start: null,
      current_period_end: null,
      ...subOverrides,
    },
    usage: { assets: 14, assetLimit },
    razorpayConfigured: true,
    plans: PLANS,
  };
}

describe('SubscriptionCard', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAppStore.setState({
      user: {
        id: 'aafc04c7-ac16-4679-a1e9-4acb168c8163',
        name: 'Test Owner',
        email: 'owner@example.com',
        phone: '9999999999',
        businessName: 'Test Rentals',
        currency: 'INR',
        timezone: 'IST',
        isDemo: false,
      } as ReturnType<typeof useAppStore.getState>['user'],
    });
  });

  afterEach(() => {
    delete window.Razorpay;
    vi.useRealTimers();
  });

  it('shows active plan, period start/end dates, amount, payment ID, and receipt reference', async () => {
    vi.spyOn(billingApi, 'getSubscription').mockResolvedValue(
      makeSubscriptionResponse(
        {
          plan_id: 'starter',
          billing_cycle: 'monthly',
          status: 'active',
          current_period_start: '2026-12-25T02:00:00.000Z',
          current_period_end: '2027-01-25T02:00:00.000Z',
          razorpay_payment_id: 'pay_UFd6SRaEEkQ7Tx',
          razorpay_order_id: 'order_UFd3Pn4U5QvyHt',
          last_payment_status: 'captured',
          last_payment_amount_paise: 99900,
          last_payment_currency: 'INR',
          last_receipt_reference: 'rnt_aafc04c7_1766523635000',
        },
        150,
      ),
    );

    render(<SubscriptionCard />);

    expect(await screen.findByText('Starter Plan · active')).toBeInTheDocument();
    expect(screen.getByText(/Active 25 Dec 2026 – 25 Jan 2027 \(monthly\)/)).toBeInTheDocument();
    expect(screen.getByText(/Receipt: rnt_aafc04c7_1766523635000/)).toBeInTheDocument();
    expect(screen.getByText(/₹999/)).toBeInTheDocument();
    expect(screen.getByText(/Payment ID: pay_UFd6SRaEEkQ7Tx/)).toBeInTheDocument();
    expect(screen.getByText('14 / 150')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Current Plan' })).toBeDisabled();
  });

  it('does NOT toast upgraded when verify returns activated=false, shows activating state, and toasts only after polling confirms active', async () => {
    let razorpayHandler: ((resp: Record<string, string>) => Promise<void>) | null = null;
    window.Razorpay = class {
      constructor(opts: Record<string, unknown>) {
        razorpayHandler = opts.handler as (resp: Record<string, string>) => Promise<void>;
      }
      open() {}
      on() {}
    };

    const successSpy = vi.spyOn(toast, 'success');
    const infoSpy = vi.spyOn(toast, 'info');

    const trialRes = makeSubscriptionResponse();
    const activeRes = makeSubscriptionResponse(
      {
        plan_id: 'starter',
        billing_cycle: 'monthly',
        status: 'active',
        current_period_start: '2026-12-25T02:00:00.000Z',
        current_period_end: '2027-01-25T02:00:00.000Z',
        razorpay_payment_id: 'pay_UFd6SRaEEkQ7Tx',
        last_payment_status: 'captured',
        last_payment_amount_paise: 99900,
        last_payment_currency: 'INR',
        last_receipt_reference: 'rnt_rcpt_123',
      },
      150,
    );

    const getSubSpy = vi
      .spyOn(billingApi, 'getSubscription')
      .mockResolvedValueOnce(trialRes)
      .mockResolvedValueOnce(activeRes);

    vi.spyOn(billingApi, 'createCheckout').mockResolvedValue({
      configured: true,
      orderId: 'order_UFd3Pn4U5QvyHt',
      amount: 99900,
      currency: 'INR',
      keyId: 'rzp_test_dummy',
      planId: 'starter',
      billingCycle: 'monthly',
      planName: 'Starter',
    });

    vi.spyOn(billingApi, 'verifyPayment').mockResolvedValue({
      verified: true,
      activated: false,
      status: 'confirming',
      message: 'Payment received. Confirming your subscription...',
      subscription: trialRes.subscription,
    });

    const user = userEvent.setup();
    render(<SubscriptionCard />);

    await screen.findByText('14-Day Free Trial · trialing');
    await user.click(screen.getByRole('button', { name: /Choose Starter/i }));

    await waitFor(() => expect(razorpayHandler).not.toBeNull());

    await act(async () => {
      await razorpayHandler!({
        razorpay_order_id: 'order_UFd3Pn4U5QvyHt',
        razorpay_payment_id: 'pay_UFd6SRaEEkQ7Tx',
        razorpay_signature: 'sig_valid',
      });
    });

    // Must NOT toast upgraded before backend confirms activation
    expect(successSpy).not.toHaveBeenCalled();
    expect(infoSpy).toHaveBeenCalledWith('Payment received, activating your plan...');
    expect(
      screen.getByText(/Payment received, activating your plan/i),
    ).toBeInTheDocument();

    // Poll completes after 1.5s interval and backend confirms active
    await waitFor(
      () => {
        expect(successSpy).toHaveBeenCalledWith('Your Starter plan is now active!');
      },
      { timeout: 3000 },
    );
    expect(getSubSpy).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Starter Plan · active')).toBeInTheDocument();
  });

  it('shows a visible error with retry button instead of swallowing failed subscription fetches', async () => {
    const spy = vi
      .spyOn(billingApi, 'getSubscription')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockResolvedValueOnce(makeSubscriptionResponse());

    const user = userEvent.setup();
    render(<SubscriptionCard />);

    expect(await screen.findByText('Network down')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    expect(await screen.findByText('14-Day Free Trial · trialing')).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
