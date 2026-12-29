import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CreditCard,
  Crown,
  Download,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  billingApi,
  type BillingSubscriptionResponse,
  type SubscriptionPaymentReceiptResponse,
  type SubscriptionPaymentRecord,
} from '@/api';
import { Button, Card, CardContent } from '@/components/ui';
import { LEGAL_CONFIG } from '@/constants/legal';
import { toast } from '@/hooks/useToast';
import { getStoredBillingCycle, setStoredBillingCycle } from '@/lib/billingPreference';
import { DEMO_READ_ONLY_MESSAGE } from '@/lib/demoSession';
import { SPRING_SNAPPY } from '@/lib/motion';
import { formatCurrency, formatDate } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { getErrorMessage } from '@/types/api';

type PaidPlanId = 'starter' | 'growth' | 'business';
type BillingCycle = 'monthly' | 'annual';

const PAYMENTS_UNAVAILABLE_TEXT =
  'Payments are temporarily unavailable. Please try again later.';
const CONFIRM_POLL_INTERVAL_MS = 1500;
const CONFIRM_MAX_ATTEMPTS = 10;

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    description?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on?: (event: 'payment.failed', handler: (resp: RazorpayFailureResponse) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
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

function getStatusBadgeClasses(status: string): string {
  switch (status) {
    case 'active':
      return 'bg-success-tint text-success border border-success-border';
    case 'expired':
    case 'past_due':
    case 'cancelled':
      return 'bg-danger-tint text-danger border border-danger-border';
    default:
      return 'bg-warning-tint text-warning border border-warning-border';
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadPrintableReceipt(receipt: SubscriptionPaymentReceiptResponse): void {
  const { payment } = receipt;
  const amountText = formatCurrency(
    payment.amount_paise / 100,
    payment.currency === 'INR' || !payment.currency ? '₹' : `${payment.currency} `,
  );
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Receipt ${escapeHtml(receipt.receiptNumber)}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:640px;margin:40px auto;padding:24px;color:#1c1917;border:1px solid #e7e2d8;border-radius:12px}
h1{font-size:20px;margin:0 0 4px}.muted{color:#57534e;font-size:12px}.note{background:#fef3c7;border:1px solid #fcd34d;padding:10px 12px;border-radius:8px;font-size:12px;margin:16px 0}
table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}td{padding:8px 0;border-bottom:1px solid #e7e2d8}.right{text-align:right;font-weight:600}</style></head>
<body>
<h1>Rentive — Payment Receipt</h1>
<p class="muted">Receipt #: ${escapeHtml(receipt.receiptNumber)} · Status: ${escapeHtml(payment.status.toUpperCase())}</p>
<div class="note"><strong>Not a GST Tax Invoice:</strong> ${escapeHtml(receipt.taxInvoiceNote)}</div>
<p class="muted"><strong>From:</strong> ${escapeHtml(LEGAL_CONFIG.entityName)} · ${escapeHtml(LEGAL_CONFIG.businessAddress)} · ${escapeHtml(LEGAL_CONFIG.gstin)}</p>
<p class="muted"><strong>Paid By:</strong> ${escapeHtml(receipt.customer.businessName || receipt.customer.contactName || 'Customer')}${receipt.customer.email ? ` (${escapeHtml(receipt.customer.email)})` : ''}</p>
<table>
  <tr><td>Plan</td><td class="right">${escapeHtml(receipt.planName)} (${escapeHtml(payment.billing_cycle)})</td></tr>
  <tr><td>Period Covered</td><td class="right">${escapeHtml(formatDate(payment.period_start))} – ${escapeHtml(formatDate(payment.period_end))}</td></tr>
  <tr><td>Paid On</td><td class="right">${escapeHtml(formatDate(payment.paid_at))}</td></tr>
  <tr><td>Razorpay Payment ID</td><td class="right">${escapeHtml(payment.razorpay_payment_id || '—')}</td></tr>
  <tr><td>Razorpay Order ID</td><td class="right">${escapeHtml(payment.razorpay_order_id || '—')}</td></tr>
  <tr><td><strong>Amount Paid (GST Inclusive)</strong></td><td class="right"><strong>${escapeHtml(amountText)}</strong></td></tr>
</table>
<p class="muted" style="margin-top:16px">${escapeHtml(receipt.renewalNote)}</p>
</body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rentive-receipt-${receipt.receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SubscriptionCard() {
  const { user } = useAppStore();
  const [data, setData] = useState<BillingSubscriptionResponse | null>(null);
  const [payments, setPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [billingCycle, setBillingCycleState] = useState<BillingCycle>(() =>
    getStoredBillingCycle(),
  );
  const setBillingCycle = useCallback((cycle: BillingCycle) => {
    setBillingCycleState(cycle);
    setStoredBillingCycle(cycle);
  }, []);
  const [checkingOutPlan, setCheckingOutPlan] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<'idle' | 'confirming' | 'delayed'>('idle');
  const [localFailure, setLocalFailure] = useState<{
    planId: PaidPlanId;
    cycle: BillingCycle;
    message: string;
  } | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearPollTimer();
    };
  }, [clearPollTimer]);

  const loadSubscription = useCallback(async (): Promise<BillingSubscriptionResponse | null> => {
    try {
      const res = await billingApi.getSubscription();
      setData(res);
      setLoadError(null);
      if (!user?.isDemo && typeof billingApi.listPayments === 'function') {
        void billingApi
          .listPayments()
          .then((hist) => setPayments(hist.payments || []))
          .catch(() => {
            // Non-fatal if payment history migration is pending
          });
      }
      return res;
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Unable to load subscription details right now.'));
      return null;
    } finally {
      setLoading(false);
    }
  }, [user?.isDemo]);

  const handleDownloadReceipt = async (paymentId: string) => {
    setDownloadingReceiptId(paymentId);
    try {
      const receipt = await billingApi.getPaymentReceipt(paymentId);
      downloadPrintableReceipt(receipt);
      toast.success('Payment receipt downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to download receipt right now.'));
    } finally {
      setDownloadingReceiptId(null);
    }
  };

  useEffect(() => {
    void loadSubscription();
  }, [loadSubscription]);

  const pollForWebhookActivation = useCallback(
    (orderId: string, paymentId: string, planName: string, attempt = 1) => {
      clearPollTimer();
      pollTimerRef.current = window.setTimeout(async () => {
        const latest = await loadSubscription();
        const sub = latest?.subscription;

        if (
          sub &&
          sub.status === 'active' &&
          (sub.razorpay_payment_id === paymentId || sub.razorpay_order_id === orderId)
        ) {
          setConfirmState('idle');
          setLocalFailure(null);
          toast.success(`Your ${planName} plan is now active!`);
          return;
        }

        if (sub && sub.last_payment_status === 'failed' && sub.pending_order_id === orderId) {
          setConfirmState('idle');
          toast.error(sub.last_payment_error || 'Your payment failed. Please try again.');
          return;
        }

        if (attempt >= CONFIRM_MAX_ATTEMPTS) {
          setConfirmState('delayed');
          return;
        }

        pollForWebhookActivation(orderId, paymentId, planName, attempt + 1);
      }, CONFIRM_POLL_INTERVAL_MS);
    },
    [clearPollTimer, loadSubscription],
  );

  const handleUpgrade = async (planId: PaidPlanId, cycleOverride?: BillingCycle) => {
    if (user?.isDemo) {
      toast.info(DEMO_READ_ONLY_MESSAGE);
      return;
    }
    const selectedCycle = cycleOverride ?? billingCycle;
    setCheckingOutPlan(planId);
    setLocalFailure(null);
    clearPollTimer();
    setConfirmState('idle');

    try {
      const checkout = await billingApi.createCheckout({
        plan_id: planId,
        billing_cycle: selectedCycle,
      });

      if (!checkout.configured) {
        toast.info(checkout.message || PAYMENTS_UNAVAILABLE_TEXT);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast.error('Unable to load checkout right now. Please check your connection and retry.');
        return;
      }

      const planName = checkout.planName || data?.plans[planId]?.name || planId;

      const rzp = new window.Razorpay({
        key: checkout.keyId,
        amount: checkout.amount,
        currency: checkout.currency || 'INR',
        name: 'Rentive',
        description: `${planName} Plan (${selectedCycle})`,
        order_id: checkout.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: { color: '#4F46E5' },
        handler: async (resp: RazorpaySuccessResponse) => {
          try {
            const verification = await billingApi.verifyPayment({
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
              plan_id: planId,
              billing_cycle: selectedCycle,
            });

            if (verification.activated) {
              setConfirmState('idle');
              setLocalFailure(null);
              toast.success(`Your ${planName} plan is now active!`);
              await loadSubscription();
              return;
            }

            setConfirmState('confirming');
            toast.info('Payment received, activating your plan...');
            pollForWebhookActivation(resp.razorpay_order_id, resp.razorpay_payment_id, planName);
          } catch (err) {
            toast.error(
              getErrorMessage(err, 'Unable to confirm payment right now. Please try again.'),
            );
          }
        },
      });

      rzp.on?.('payment.failed', (resp: RazorpayFailureResponse) => {
        const message =
          resp.error?.description?.trim() ||
          'Your payment could not be completed. Please try again.';
        setConfirmState('idle');
        setLocalFailure({ planId, cycle: selectedCycle, message });
        toast.error(message);
        void loadSubscription();
      });

      rzp.open();
    } catch (err) {
      toast.error(getErrorMessage(err, PAYMENTS_UNAVAILABLE_TEXT));
    } finally {
      setCheckingOutPlan(null);
    }
  };

  const handleManualRefresh = async () => {
    const latest = await loadSubscription();
    if (latest?.subscription.status === 'active' && confirmState === 'delayed') {
      setConfirmState('idle');
      const activePlanName =
        latest.subscription.plan_id === 'trial'
          ? 'Trial'
          : latest.plans[latest.subscription.plan_id]?.name || latest.subscription.plan_id;
      toast.success(`Your ${activePlanName} plan is now active!`);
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

  if (!data) {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5 text-xs">
          <div className="flex items-center gap-2 text-ink-secondary">
            <AlertCircle className="text-ink-muted h-4 w-4 shrink-0" />
            <span>{loadError || 'Unable to load subscription details right now.'}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void loadSubscription()}
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { subscription, usage, razorpayConfigured, plans } = data;
  const currentPlanLabel =
    subscription.plan_id === 'trial'
      ? '14-Day Free Trial'
      : `${plans[subscription.plan_id]?.name || subscription.plan_id} Plan`;
  const usagePct = usage.assetLimit
    ? Math.min(100, Math.round((usage.assets / usage.assetLimit) * 100))
    : 0;

  const serverFailureActive = subscription.last_payment_status === 'failed';
  const showFailureBanner = confirmState === 'idle' && (Boolean(localFailure) || serverFailureActive);
  const failureMessage =
    localFailure?.message ||
    subscription.last_payment_error ||
    'Your payment could not be completed. Please try again.';
  const retryPlanId: PaidPlanId =
    localFailure?.planId ||
    subscription.pending_plan_id ||
    (subscription.plan_id === 'trial' ? 'starter' : subscription.plan_id);
  const retryCycle: BillingCycle =
    localFailure?.cycle || subscription.pending_billing_cycle || billingCycle;

  return (
    <Card>
      <CardContent className="space-y-5 p-4 md:p-5">
        <div className="border-edge flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <div className="flex items-center gap-2">
            <Crown className="text-accent h-4.5 w-4.5" />
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Subscription &amp; Plan
            </h3>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold whitespace-nowrap capitalize ${getStatusBadgeClasses(
              subscription.status,
            )}`}
          >
            {currentPlanLabel} · {subscription.status}
          </span>
        </div>

        {/* Status & Usage */}
        <div className="bg-surface-field border-edge flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-ink text-sm font-bold">{currentPlanLabel}</p>
            <p className="text-ink-muted mt-0.5 text-xs">
              {subscription.status === 'expired'
                ? subscription.plan_id === 'trial' && subscription.trial_ends_at
                  ? `Trial ended ${formatDate(subscription.trial_ends_at)}. Choose a plan to continue.`
                  : subscription.current_period_end
                    ? `Plan expired ${formatDate(subscription.current_period_end)}. Renew below to continue.`
                    : 'Your plan has expired. Choose a plan below to continue.'
                : subscription.plan_id === 'trial' && subscription.trial_ends_at
                  ? `Trial ends ${formatDate(subscription.trial_ends_at)}`
                  : subscription.current_period_start && subscription.current_period_end
                    ? `Active ${formatDate(subscription.current_period_start)} – ${formatDate(subscription.current_period_end)} (${subscription.billing_cycle})`
                    : subscription.current_period_end
                      ? `Renews / active through ${formatDate(subscription.current_period_end)} (${subscription.billing_cycle})`
                      : 'Manage or upgrade your plan below.'}
            </p>
            {subscription.plan_id !== 'trial' &&
              (subscription.last_receipt_reference ||
                subscription.razorpay_payment_id ||
                subscription.last_payment_amount_paise) && (
                <p className="text-ink-subtle mt-1 text-[11px] break-all tabular-nums">
                  {[
                    subscription.last_receipt_reference
                      ? `Receipt: ${subscription.last_receipt_reference}`
                      : null,
                    subscription.last_payment_amount_paise
                      ? `${formatCurrency(
                          subscription.last_payment_amount_paise / 100,
                          subscription.last_payment_currency === 'INR' ||
                            !subscription.last_payment_currency
                            ? '₹'
                            : `${subscription.last_payment_currency} `,
                        )}`
                      : null,
                    subscription.razorpay_payment_id
                      ? `Payment ID: ${subscription.razorpay_payment_id}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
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

        {user?.isDemo && (
          <div className="bg-accent-tint border-accent/35 text-ink flex items-start gap-2.5 rounded-xl border p-3 text-xs">
            <AlertCircle className="text-accent mt-0.5 h-4 w-4 shrink-0" />
            <span>Sample Growth Plan active in Demo Mode. Billing is disabled here.</span>
          </div>
        )}

        {!user?.isDemo && !razorpayConfigured && (
          <div className="bg-surface-field border-edge text-ink-secondary flex items-start gap-2.5 rounded-xl border p-3 text-xs">
            <AlertCircle className="text-ink-muted mt-0.5 h-4 w-4 shrink-0" />
            <span>{PAYMENTS_UNAVAILABLE_TEXT}</span>
          </div>
        )}

        {confirmState === 'confirming' && (
          <div className="bg-brand-tint/60 border-edge-strong/60 text-ink flex items-center gap-2.5 rounded-xl border p-3 text-xs">
            <Loader2 className="text-brand h-4 w-4 shrink-0 animate-spin" />
            <span>Payment received, activating your plan... This will update automatically.</span>
          </div>
        )}

        {confirmState === 'delayed' && (
          <div className="bg-brand-tint/60 border-edge-strong/60 text-ink flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-xs">
            <span>Payment received, activating shortly. Refresh to check your plan status.</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={handleManualRefresh}
            >
              Refresh status
            </Button>
          </div>
        )}

        {showFailureBanner && (
          <div className="border-danger-border bg-danger-tint text-danger flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-xs">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Payment failed</p>
                <p className="mt-0.5 opacity-90">{failureMessage}</p>
              </div>
            </div>
            {razorpayConfigured && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={checkingOutPlan === retryPlanId}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => handleUpgrade(retryPlanId, retryCycle)}
              >
                Retry Payment
              </Button>
            )}
          </div>
        )}

        {subscription.last_payment_status === 'refunded' && confirmState === 'idle' && (
          <div className="bg-surface-field border-edge text-ink-secondary flex items-start gap-2.5 rounded-xl border p-3 text-xs">
            <AlertCircle className="text-ink-muted mt-0.5 h-4 w-4 shrink-0" />
            <span>Your most recent subscription payment was refunded.</span>
          </div>
        )}

        {/* Billing Cycle Toggle */}
        <div className="flex items-center justify-end">
          <div
            role="group"
            aria-label="Billing cycle"
            className="bg-surface-muted border-edge inline-flex rounded-xl border p-1"
          >
            {(['monthly', 'annual'] as const).map((cycle) => {
              const isSelected = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setBillingCycle(cycle)}
                  className={`relative cursor-pointer rounded-lg px-3 py-1 text-xs font-bold capitalize transition-colors ${
                    isSelected ? 'text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="subscriptionBillingToggle"
                      transition={SPRING_SNAPPY}
                      className="bg-surface border-edge absolute inset-0 rounded-lg border shadow-xs"
                    />
                  )}
                  <span className="relative z-10">
                    {cycle === 'annual' ? 'Annual (-20%)' : 'Monthly'}
                  </span>
                </button>
              );
            })}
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
                    ? 'border-accent/50 bg-accent-tint/50'
                    : 'border-edge bg-surface'
                }`}
              >
                <div>
                  <p className="font-display text-ink text-base font-bold">{p.name}</p>
                  <p className="font-display text-ink tabular-nums mt-1 text-2xl font-bold">
                    {formatCurrency(displayPrice, '₹')}
                    <span className="text-ink-muted text-xs font-medium">/mo</span>
                  </p>
                  <p className="text-ink-muted mt-0.5 text-[11px] tabular-nums">
                    {billingCycle === 'annual'
                      ? `${formatCurrency(p.annualTotalInr, '₹')} charged once/year · GST included`
                      : 'GST included · manual renewal (no auto-charge)'}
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
                  disabled={
                    Boolean(user?.isDemo) ||
                    isCurrent ||
                    !razorpayConfigured ||
                    confirmState === 'confirming'
                  }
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
        <p className="text-ink-muted text-[11px] leading-relaxed">
          Prepaid one-time plans with <strong>manual renewal only</strong> — no automatic
          recurring charge. Prices are GST-inclusive. Downloadable receipts confirm payment and
          are not formal GST tax invoices until owner/CA format confirmation.
        </p>

        {/* Payment History */}
        {!user?.isDemo && payments.length > 0 && (
          <div className="border-edge space-y-2.5 border-t pt-4">
            <h4 className="text-ink-subtle text-[11px] font-bold tracking-widest uppercase">
              Payment History
            </h4>
            <div className="space-y-2">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="bg-surface-field border-edge flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="text-ink font-semibold capitalize">
                      {plans[payment.plan_id]?.name || payment.plan_id} · {payment.billing_cycle} ·{' '}
                      <span className="tabular-nums">
                        {formatCurrency(
                          payment.amount_paise / 100,
                          payment.currency === 'INR' || !payment.currency
                            ? '₹'
                            : `${payment.currency} `,
                        )}
                      </span>
                    </p>
                    <p className="text-ink-muted truncate text-[11px] tabular-nums">
                      {formatDate(payment.paid_at)} · {payment.status}
                      {payment.razorpay_payment_id ? ` · ${payment.razorpay_payment_id}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    loading={downloadingReceiptId === payment.id}
                    icon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => void handleDownloadReceipt(payment.id)}
                  >
                    Receipt
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
