import { useEffect, useState } from 'react';
import { Check, CreditCard, Crown, Loader2, Sparkles } from 'lucide-react';
import { billingApi, type BillingSubscriptionResponse } from '@/api';
import { Button, Card, CardContent } from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { getErrorMessage } from '@/types/api';

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function SubscriptionCard() {
  const { user } = useAppStore();
  const [data, setData] = useState<BillingSubscriptionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');
  const [checkingOutPlan, setCheckingOutPlan] = useState<string | null>(null);

  const loadSubscription = async () => {
    try {
      const res = await billingApi.getSubscription();
      setData(res);
    } catch {
      // Silently ignore if billing table/route is unavailable offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSubscription();
  }, []);

  const handleUpgrade = async (planId: 'starter' | 'growth' | 'business') => {
    setCheckingOutPlan(planId);
    try {
      const checkout = await billingApi.createCheckout({
        plan_id: planId,
        billing_cycle: billingCycle,
      });

      if (!checkout.configured) {
        toast.info(
          checkout.message || 'Razorpay keys are not configured yet. Add them to backend .env.',
        );
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast.error('Failed to load Razorpay Checkout. Check your internet connection.');
        return;
      }

      const rzp = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency || 'INR',
        name: 'Rentive',
        description: `${checkout.planName} Plan (${billingCycle})`,
        order_id: checkout.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: { color: '#735c00' },
        handler: async (resp: RazorpaySuccessResponse) => {
          try {
            await billingApi.verifyPayment({
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
              plan_id: planId,
              billing_cycle: billingCycle,
            });
            toast.success(`Upgraded to ${checkout.planName}!`);
            await loadSubscription();
          } catch (err) {
            toast.error(getErrorMessage(err, 'Payment verification failed. Contact support.'));
          }
        },
      });

      rzp.open();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to start checkout.'));
    } finally {
      setCheckingOutPlan(null);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 p-5 text-xs text-ink-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading subscription details...
        </CardContent>
      </Card>
    );
  }

  if (!data) return null;

  const { subscription, usage, razorpayConfigured, plans } = data;
  const currentPlanLabel =
    subscription.plan_id === 'trial'
      ? '14-Day Free Trial'
      : `${plans[subscription.plan_id]?.name || subscription.plan_id} Plan`;
  const usagePct = usage.assetLimit
    ? Math.min(100, Math.round((usage.assets / usage.assetLimit) * 100))
    : 0;

  return (
    <Card>
      <CardContent className="space-y-5 p-4 md:p-5">
        <div className="border-edge flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <Crown className="text-brand-accent h-4.5 w-4.5" />
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Subscription &amp; Plan
            </h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold capitalize ${
              subscription.status === 'active'
                ? 'bg-green-50 text-green-700 dark:bg-green-950/60 dark:text-green-300'
                : 'bg-brand-tint text-brand dark:text-amber-300'
            }`}
          >
            {currentPlanLabel} · {subscription.status}
          </span>
        </div>

        {/* Status & Usage */}
        <div className="bg-surface-field border-edge flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-ink text-sm font-bold">{currentPlanLabel}</p>
            <p className="text-ink-muted mt-0.5 text-xs">
              {subscription.plan_id === 'trial' && subscription.trial_ends_at
                ? `Trial ends ${formatDate(subscription.trial_ends_at)}`
                : subscription.current_period_end
                  ? `Active through ${formatDate(subscription.current_period_end)} (${subscription.billing_cycle})`
                  : 'Manage or upgrade your plan below.'}
            </p>
          </div>
          <div className="w-full sm:w-48">
            <div className="mb-1 flex justify-between text-[11px] font-semibold">
              <span className="text-ink-muted">Assets Used</span>
              <span className="text-ink tabular-nums">
                {usage.assets} / {usage.assetLimit ?? '∞'}
              </span>
            </div>
            {usage.assetLimit && (
              <div className="bg-surface-subtle h-2 overflow-hidden rounded-full">
                <div
                  className="bg-brand h-full rounded-full transition-all"
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            )}
          </div>
        </div>

        {!razorpayConfigured && (
          <div className="bg-brand-tint/60 border-edge-strong/60 text-ink-secondary flex items-start gap-2.5 rounded-xl border p-3 text-xs">
            <Sparkles className="text-brand mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Razorpay setup pending:</strong> Add <code>RAZORPAY_KEY_ID</code> and{' '}
              <code>RAZORPAY_KEY_SECRET</code> to backend <code>.env</code> to activate live UPI /
              Card checkout.
            </span>
          </div>
        )}

        {/* Billing Cycle Toggle */}
        <div className="flex items-center justify-end">
          <div className="bg-surface-muted border-edge inline-flex rounded-xl border p-1">
            {(['monthly', 'annual'] as const).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setBillingCycle(cycle)}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-bold capitalize transition-colors ${
                  billingCycle === cycle
                    ? 'bg-surface text-ink border-edge border shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {cycle === 'annual' ? 'Annual (-20%)' : 'Monthly'}
              </button>
            ))}
          </div>
        </div>

        {/* Plan Options */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(['starter', 'growth', 'business'] as const).map((planKey) => {
            const p = plans[planKey];
            const isCurrent = subscription.plan_id === planKey && subscription.status === 'active';
            const displayPrice =
              billingCycle === 'annual' ? Math.round(p.annualTotalInr / 12) : p.monthlyInr;

            return (
              <div
                key={planKey}
                className={`flex flex-col justify-between rounded-2xl border p-4 ${
                  planKey === 'growth'
                    ? 'border-brand-accent/60 bg-brand-tint/30'
                    : 'border-edge bg-surface'
                }`}
              >
                <div>
                  <p className="font-display text-ink text-base font-bold">{p.name}</p>
                  <p className="font-display text-ink tabular-nums mt-1 text-2xl font-bold">
                    {formatCurrency(displayPrice, '₹')}
                    <span className="text-ink-muted text-xs font-medium">/mo</span>
                  </p>
                  <p className="text-ink-muted mt-1.5 flex items-center gap-1 text-xs">
                    <Check className="text-success h-3.5 w-3.5" />
                    {p.assetLimit ? `Up to ${p.assetLimit} assets` : 'Unlimited assets'}
                  </p>
                </div>

                <Button
                  type="button"
                  variant={planKey === 'growth' ? 'primary' : 'secondary'}
                  size="sm"
                  disabled={isCurrent}
                  loading={checkingOutPlan === planKey}
                  icon={!isCurrent ? <CreditCard className="h-3.5 w-3.5" /> : undefined}
                  onClick={() => handleUpgrade(planKey)}
                  className="mt-4 w-full"
                >
                  {isCurrent ? 'Current Plan' : `Choose ${p.name}`}
                </Button>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
