import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Check, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import {
  PRICING_CURRENCY_META,
  PRICING_TIERS,
  SUPPORT_CONTACT,
  type PricingCurrency,
} from '@/constants/marketing';
import { trackEvent } from '@/lib/analytics';
import { getStoredBillingCycle, setStoredBillingCycle } from '@/lib/billingPreference';
import { EASE_OUT_EXPO, SPRING_SNAPPY, VIEWPORT_ONCE } from '@/lib/motion';

const CURRENCIES: PricingCurrency[] = ['INR', 'USD', 'EUR', 'GBP'];

export function PricingSection() {
  const [annual, setAnnualState] = useState(() => getStoredBillingCycle() === 'annual');
  const setAnnual = (nextAnnual: boolean) => {
    setAnnualState(nextAnnual);
    setStoredBillingCycle(nextAnnual ? 'annual' : 'monthly');
  };
  const [currency, setCurrency] = useState<PricingCurrency>('INR');

  const meta = PRICING_CURRENCY_META[currency];
  const formatPrice = (val: number) => new Intl.NumberFormat(meta.locale).format(val);

  return (
    <section id="pricing" className="py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
            Simple Pricing
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Transparent plans that scale with your fleet.
          </h2>
          <p className="text-ink-secondary mt-3 text-sm sm:text-base">
            Start with a 14-day free trial. No credit card required. Cancel anytime (effective at
            the end of your current billing period).
          </p>

          {/* Controls: Billing cycle + Currency */}
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <div className="bg-surface-muted border-edge inline-flex items-center rounded-xl border p-1">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`relative cursor-pointer rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                  !annual ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {!annual && (
                  <motion.span
                    layoutId="billingTogglePill"
                    transition={SPRING_SNAPPY}
                    className="bg-surface border-edge absolute inset-0 rounded-lg border shadow-xs"
                  />
                )}
                <span className="relative z-10">Monthly</span>
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`relative cursor-pointer rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                  annual ? 'text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {annual && (
                  <motion.span
                    layoutId="billingTogglePill"
                    transition={SPRING_SNAPPY}
                    className="bg-surface border-edge absolute inset-0 rounded-lg border shadow-xs"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1.5">
                  Annual
                  <span className="bg-brand-tint text-brand rounded-md px-1.5 py-0.5 text-[10px]">
                    -20%
                  </span>
                </span>
              </button>
            </div>

            <div className="bg-surface-muted border-edge inline-flex items-center rounded-xl border p-1">
              {CURRENCIES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    currency === code
                      ? 'bg-surface text-ink border-edge border shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {PRICING_CURRENCY_META[code].symbol} {code}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3 Tier Cards */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {PRICING_TIERS.map((tier, idx) => {
            const price = annual ? tier.annualMonthly[currency] : tier.monthly[currency];
            return (
              <motion.div
                key={tier.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={VIEWPORT_ONCE}
                transition={{ duration: 0.38, delay: idx * 0.05, ease: EASE_OUT_EXPO }}
                className={`bg-surface relative flex flex-col rounded-3xl border p-6 transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 sm:p-6 lg:p-7 ${
                  tier.highlighted
                    ? 'border-accent/55 ring-accent/25 shadow-xl ring-1 hover:shadow-2xl'
                    : 'border-edge shadow-sm hover:shadow-md'
                }`}
              >
                {tier.badge && (
                  <span className="bg-brand text-brand-contrast absolute -top-3 left-6 rounded-full px-3 py-1 text-[11px] font-bold tracking-wide shadow-sm">
                    {tier.badge}
                  </span>
                )}

                <div className="space-y-2">
                  <h3 className="font-display text-ink text-xl font-bold">{tier.name}</h3>
                  <p className="text-ink-secondary min-h-[2.5rem] text-xs leading-relaxed">
                    {tier.tagline}
                  </p>
                </div>

                <div className="my-6 space-y-1">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <span className="font-display text-ink tabular-nums text-4xl font-bold tracking-tight md:text-3xl lg:text-[2.1rem]">
                      {meta.symbol}
                      {formatPrice(price)}
                    </span>
                    <span className="text-ink-muted text-xs font-medium">
                      / month{annual ? ' eq.' : ''}, GST included
                    </span>
                  </div>
                  {annual && (
                    <p className="text-ink-secondary text-xs font-semibold tabular-nums">
                      {meta.symbol}
                      {formatPrice(price * 12)}/yr charged once · GST included
                    </p>
                  )}
                </div>

                <Link
                  to={ROUTES.SIGNUP}
                  onClick={() =>
                    trackEvent('lp_cta_start_free_click', { location: `pricing_${tier.id}` })
                  }
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-all ${
                    tier.highlighted
                      ? 'bg-brand hover:bg-brand-hover text-brand-contrast shadow-md'
                      : 'bg-surface-muted hover:bg-surface-subtle text-ink border-edge border'
                  }`}
                >
                  {tier.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <div className="border-edge mt-6 space-y-2 border-t pt-5">
                  {tier.limits.map((limit) => (
                    <p key={limit} className="text-ink text-xs font-bold">
                      {limit}
                    </p>
                  ))}
                </div>

                <ul className="mt-5 flex-1 space-y-2.5">
                  {tier.features.map((feat) => (
                    <li
                      key={feat}
                      className="text-ink-secondary flex items-start gap-2.5 text-xs leading-relaxed"
                    >
                      <Check className="text-success mt-0.5 h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            );
          })}
        </div>

        {/* Pricing Notes: Tax, Limits, Overage, WhatsApp & Trial */}
        <div className="bg-surface-field border-edge text-ink-secondary mt-6 space-y-1.5 rounded-2xl border p-4 text-xs leading-relaxed">
          <p>
            <strong className="text-ink">Billing &amp; taxes:</strong> All subscription prices are
            GST-inclusive — checkout charges the exact displayed plan price with no extra tax added
            on top. Plans are prepaid one-time payments (manual renewal only, no auto-charge).
            Annual prices show the monthly equivalent billed yearly. Fees are non-refundable for
            partial billing periods except where required by law.
          </p>
          <p>
            <strong className="text-ink">Plan limits &amp; WhatsApp:</strong> Approaching your
            asset limit never affects existing bookings — upgrade to add more assets. Today, all
            plans include one-tap manual WhatsApp sharing; automated WhatsApp API reminders are not
            live yet.
          </p>
          <p>
            <strong className="text-ink">After your trial (30-day retention):</strong> Workspace
            access pauses when a 14-day trial or prepaid plan ends until you renew manually. Data is
            retained for 30 days so you can export or reactivate, then deleted or anonymised
            following manual review (unless required longer by law, tax, or dispute obligations).
          </p>
        </div>

        {/* Enterprise Custom Strip */}
        <div className="bg-surface-alt border-edge mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-ink text-lg font-bold">
              Need custom setup or bulk migration?
            </p>
            <p className="text-ink-secondary mt-0.5 text-xs sm:text-sm">
              Talk directly with our team for custom enterprise workflows, onboarding help, and
              tailored billing.
            </p>
          </div>
          <a
            href={SUPPORT_CONTACT.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex shrink-0 items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-bold shadow-xs transition-colors"
          >
            <MessageCircle className="text-success h-4 w-4" />
            Chat on WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
