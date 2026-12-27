import { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  Play,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { HERO_REVENUE_DEMO } from '@/constants/marketing';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '@/lib/motion';

type PeriodKey = keyof typeof HERO_REVENUE_DEMO;

const PERIODS: { id: PeriodKey; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

interface HeroSectionProps {
  isAuthenticated?: boolean;
  onTryDemo?: () => void;
  startingDemo?: boolean;
}

export function HeroSection({
  isAuthenticated = false,
  onTryDemo,
  startingDemo = false,
}: HeroSectionProps) {
  const [period, setPeriod] = useState<PeriodKey>('month');
  const active = HERO_REVENUE_DEMO[period];

  return (
    <section
      id="top"
      className="relative overflow-hidden pt-10 pb-16 sm:pt-12 sm:pb-16 lg:pt-14 lg:pb-20"
    >
      {/* Subtle indigo + brass ambient glows */}
      <div className="bg-brand/10 pointer-events-none absolute top-[-12%] left-[8%] h-[420px] w-[420px] rounded-full blur-3xl" />
      <div className="bg-accent-bright/10 pointer-events-none absolute top-[18%] right-[2%] h-[360px] w-[360px] rounded-full blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10">
        {/* Left: Copy & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
          className="lg:col-span-6"
        >
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.02, ease: EASE_OUT_EXPO }}
            className="bg-brand-tint border-brand/25 mb-6 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5"
          >
            <span className="bg-accent-bright h-2 w-2 rounded-full" />
            <span className="text-brand-text text-xs font-bold tracking-wide">
              Works on Web · Mobile Apps Coming Soon
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.08, ease: EASE_OUT_EXPO }}
            className="font-display text-ink text-4xl leading-[1.08] font-bold tracking-tight sm:text-[2.65rem] lg:text-[2.85rem] xl:text-[3.1rem]"
          >
            Run your entire rental business.{' '}
            <span className="text-brand-text">Without spreadsheet chaos.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.14, ease: EASE_OUT_EXPO }}
            className="text-ink-secondary mt-5 max-w-xl text-base leading-relaxed sm:text-[15.5px] lg:text-[16.5px]"
          >
            Track assets, check date overlaps to reduce double-bookings, scan QR codes, manage
            security deposits, generate GST-ready PDF invoices, and share pre-filled WhatsApp
            updates — from your phone or desk.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <Link
              to={isAuthenticated ? ROUTES.DASHBOARD : ROUTES.SIGNUP}
              onClick={() =>
                trackEvent(
                  isAuthenticated ? 'lp_cta_dashboard_click' : 'lp_cta_start_free_click',
                  { location: 'hero' },
                )
              }
              className="bg-brand hover:bg-brand-hover text-brand-contrast shadow-brand/20 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0 sm:px-5 sm:py-3"
            >
              {isAuthenticated ? 'Open Dashboard' : 'Start 14-Day Free Trial'}
              <ArrowRight className="h-4.5 w-4.5" />
            </Link>

            {isAuthenticated || !onTryDemo ? (
              <a
                href="#features"
                className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3.5 text-sm font-semibold shadow-sm transition-all sm:px-5 sm:py-3"
              >
                <Compass className="text-brand-text h-4.5 w-4.5" />
                Explore Features
              </a>
            ) : (
              <button
                type="button"
                disabled={startingDemo}
                onClick={onTryDemo}
                className="border-edge-strong bg-surface hover:bg-surface-muted text-ink inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-6 py-3.5 text-sm font-semibold shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:py-3"
              >
                {startingDemo ? (
                  <Loader2 className="text-brand-text h-4.5 w-4.5 animate-spin" />
                ) : (
                  <Play className="text-brand-text h-4.5 w-4.5" />
                )}
                {startingDemo ? 'Opening Demo...' : 'Try Live Demo'}
              </button>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, delay: 0.26, ease: EASE_OUT_EXPO }}
            className="text-ink-muted mt-7 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs font-medium"
          >
            {[
              'Guided setup',
              'No credit card required',
              'Multi-currency (₹, $, €, £)',
              'Light & Dark mode',
            ].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="text-success h-3.5 w-3.5 stroke-[2.5]" />
                {item}
              </span>
            ))}
          </motion.div>
        </motion.div>

        {/* Right: Interactive Layered Product Preview */}
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1, ease: EASE_OUT_EXPO }}
          className="relative mx-auto w-full max-w-lg lg:col-span-6 lg:max-w-none"
        >
          {/* Main Dark Indigo-Charcoal Revenue Hero Card (stays dark in both modes per v2 spec) */}
          <div className="relative overflow-hidden rounded-3xl border border-[#3730A3]/35 bg-gradient-to-br from-[#1E1B4B] via-[#171512] to-[#121110] p-6 text-[#F5F1E8] shadow-2xl sm:p-7">
            <div className="pointer-events-none absolute top-[-30%] right-[-15%] h-56 w-56 rounded-full bg-[#818CF8]/18 blur-3xl" />

            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-lg" />
                <div>
                  <p className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#B8AFA0] uppercase">
                    Sample Revenue
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-bold tracking-normal text-[#E3B341] normal-case">
                      Sample data
                    </span>
                  </p>
                  <p className="text-xs font-medium text-[#D6CFC2]">Lumiere Studio Rentals (sample)</p>
                </div>
              </div>

              <div className="flex items-center gap-0.5 rounded-xl border border-white/10 bg-white/5 p-1">
                {PERIODS.map((p) => {
                  const isActive = period === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPeriod(p.id)}
                      className={`relative cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:py-1 ${
                        isActive ? 'text-[#17132E]' : 'text-[#D6CFC2] hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="heroRevenuePill"
                          transition={SPRING_SNAPPY}
                          className="absolute inset-0 rounded-lg bg-[#A5B4FC]"
                        />
                      )}
                      <span className="relative z-10">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative mt-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <motion.p
                  key={period}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="font-display tabular-nums text-4xl font-bold tracking-tight text-white sm:text-[2.15rem] lg:text-[2.35rem]"
                >
                  {active.amount}
                </motion.p>
                <p className="mt-1.5 flex items-center gap-2 text-xs text-[#D6CFC2]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#123524] border border-[#1F5C3A] px-2 py-0.5 font-semibold text-[#6EE7A8]">
                    <TrendingUp className="h-3 w-3" />
                    {active.growth}
                  </span>
                  <span>{active.bookings}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-right">
                <p className="text-[10px] font-semibold tracking-wider text-[#B8AFA0] uppercase">
                  Fleet Utilized
                </p>
                <p className="font-display tabular-nums text-xl font-bold text-[#E3B341]">84%</p>
              </div>
            </div>

            {/* Mini Inventory Health Bar */}
            <div className="relative mt-6 space-y-2 border-t border-white/10 pt-4">
              <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#D6CFC2]">
                <span>Inventory Health</span>
                <span className="tabular-nums">42 Available · 26 Rented · 3 Service</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div className="w-[59%] bg-[#34D399]" />
                <div className="w-[36%] bg-[#818CF8]" />
                <div className="w-[5%] bg-[#FBBF24]" />
              </div>
            </div>
          </div>

          {/* Lower Floating Cards Row */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Today's Agenda Card */}
            <div className="bg-surface border-edge rounded-2xl border p-4 shadow-lg sm:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-ink flex items-center gap-1.5 text-xs font-bold">
                  <CalendarCheck2 className="text-brand-text h-4 w-4" />
                  Today&apos;s Agenda
                </span>
                <span className="bg-brand-tint text-brand-text border-brand/20 rounded-full border px-2 py-0.5 text-[10px] font-bold">
                  2 due
                </span>
              </div>
              <div className="space-y-2.5">
                <div className="bg-surface-field border-edge flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-ink truncate text-xs font-semibold">Sony A7 IV Kit</p>
                    <p className="text-ink-muted truncate text-[10.5px]">Arjun M. · Pickup 11:00</p>
                  </div>
                  <span className="bg-brand text-brand-contrast shrink-0 rounded-lg px-2 py-1 text-[10px] font-bold">
                    Handover
                  </span>
                </div>
                <div className="bg-surface-field border-edge flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-ink truncate text-xs font-semibold">PS5 Dual Bundle</p>
                    <p className="text-ink-muted truncate text-[10.5px]">Priya S. · Return 17:30</p>
                  </div>
                  <span className="bg-success-tint text-success border-success-border shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold">
                    Check In
                  </span>
                </div>
              </div>
            </div>

            {/* Instant Invoice & WhatsApp Toast Card */}
            <div className="bg-surface border-edge flex flex-col justify-between rounded-2xl border p-4 shadow-lg sm:col-span-5">
              <div className="flex items-center gap-2">
                <span className="bg-success-tint text-success border-success-border flex h-7 w-7 items-center justify-center rounded-full border">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-ink text-xs font-bold">Invoice Ready</p>
                  <p className="text-ink-muted font-mono text-[10px]">#RN-1042</p>
                </div>
              </div>
              <div className="border-edge mt-3 space-y-1.5 border-t pt-2.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Advance Paid</span>
                  <span className="text-success tabular-nums font-semibold">₹4,000</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Deposit Held</span>
                  <span className="text-ink tabular-nums font-semibold">₹5,000</span>
                </div>
              </div>
              <div className="bg-success-tint text-success border-success-border mt-3 rounded-lg border px-2.5 py-1.5 text-center text-[10.5px] font-bold">
                Ready to share on WhatsApp
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
