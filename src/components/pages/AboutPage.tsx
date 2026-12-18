import { motion } from 'motion/react';
import {
  ArrowRight,
  Compass,
  Globe2,
  HeartHandshake,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/landing/PublicLayout';
import { StoreBadges } from '@/components/landing/StoreBadges';
import { SeoHead } from '@/components/shared/SeoHead';
import { ROUTES } from '@/constants';
import { BRAND_META, INDUSTRIES } from '@/constants/marketing';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO } from '@/lib/motion';

const VALUES = [
  {
    icon: Zap,
    title: 'Speed at the Counter',
    desc: 'Every handover, availability check, and invoice should take seconds — never buried under five layers of menus.',
  },
  {
    icon: ShieldCheck,
    title: 'Trust by Default',
    desc: 'Your customers, bookings, and earnings are isolated per workspace with Row Level Security and clear deposit tracking.',
  },
  {
    icon: Sparkles,
    title: 'Concierge-Grade Polish',
    desc: 'When you rent out high-value gear, cameras, vehicles, or luxury attire, your software and invoices should match your brand.',
  },
  {
    icon: HeartHandshake,
    title: 'Built with Operators',
    desc: 'No bloated enterprise fluff. Every feature maps directly to real daily rental workflows from quote to return.',
  },
] as const;

const HIGHLIGHTS = [
  { label: 'Platforms', value: 'Web · Android · iOS' },
  { label: 'Currencies', value: '4 Global (₹ $ € £)' },
  { label: 'Timezones', value: '6 Supported Zones' },
  { label: 'Setup Time', value: 'Under 2 Minutes' },
] as const;

interface AboutPageProps {
  isAuthenticated?: boolean;
}

export default function AboutPage({ isAuthenticated = false }: AboutPageProps) {
  return (
    <PublicLayout isAuthenticated={isAuthenticated}>
      {({ onOpenComingSoon }) => (
        <>
          <SeoHead
            title="About Rentive — Built for Modern Rental Businesses"
            description="Learn why we built Rentive: an elegant, mobile-first rental management platform helping equipment, camera, vehicle, gaming, event, and boutique rental operators run calmly and profitably."
            path={ROUTES.ABOUT}
            jsonLd={{
              '@context': 'https://schema.org',
              '@type': 'AboutPage',
              name: 'About Rentive',
              description:
                'Mission, story, and principles behind the Rentive rental management platform.',
            }}
          />

          {/* Hero */}
          <section className="relative overflow-hidden py-14 sm:py-18 lg:py-20">
            <div className="bg-brand-accent/12 pointer-events-none absolute top-[-15%] left-[10%] h-80 w-80 rounded-full blur-3xl" />
            <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                className="space-y-5"
              >
                <span className="bg-brand-tint border-edge-strong/60 text-brand inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold">
                  <Compass className="h-3.5 w-3.5" />
                  About {BRAND_META.name}
                </span>
                <h1 className="font-display text-ink text-3xl leading-[1.1] font-bold tracking-tight sm:text-4xl lg:text-[2.75rem]">
                  Helping rental operators trade chaos for calm control.
                </h1>
                <p className="text-ink-secondary mx-auto max-w-2xl text-sm leading-relaxed sm:text-base lg:text-[17px]">
                  Most rental businesses still juggle notebooks, spreadsheets, and endless WhatsApp
                  threads. We built {BRAND_META.name} to give independent and growing operators an
                  operating system that feels effortless, looks refined, and works everywhere they
                  do.
                </p>
              </motion.div>
            </div>
          </section>

          {/* Snapshot Strip */}
          <section className="border-edge bg-surface-alt border-y py-10">
            <div className="mx-auto grid max-w-5xl grid-cols-2 gap-6 px-4 sm:px-6 lg:grid-cols-4">
              {HIGHLIGHTS.map((item) => (
                <div key={item.label} className="text-center">
                  <p className="font-display text-ink text-lg font-bold sm:text-xl">{item.value}</p>
                  <p className="text-ink-muted mt-1 text-xs font-semibold tracking-wider uppercase">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Story */}
          <section className="py-14 sm:py-20">
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-4 lg:col-span-6">
                <p className="text-brand dark:text-brand-accent text-xs font-bold tracking-widest uppercase">
                  Our Story
                </p>
                <h2 className="font-display text-ink text-2xl font-bold tracking-tight sm:text-3xl">
                  Built from watching real rental counters work at peak rush.
                </h2>
                <p className="text-ink-secondary text-sm leading-relaxed sm:text-base">
                  Whether renting out cinema cameras, gaming consoles, vehicles, wedding decor, or
                  heavy tools, every operator faces the same pressure: keeping assets booked without
                  double-booking, collecting deposits and balances accurately, and presenting a
                  trustworthy brand to every client.
                </p>
                <p className="text-ink-secondary text-sm leading-relaxed sm:text-base">
                  Existing tools were either bloated desktop ERPs built in the 2000s or fragile
                  spreadsheets that broke every weekend. {BRAND_META.name} brings conflict-free
                  scheduling, QR lookup, GST-ready PDF invoices, WhatsApp messaging, maintenance
                  tracking, and yield analytics into one fast, mobile-first workspace.
                </p>
              </div>

              <div className="bg-surface border-edge space-y-5 rounded-3xl border p-6 shadow-sm sm:p-8 lg:col-span-6">
                <div className="flex items-center gap-3">
                  <img src="/favicon.svg" alt="Rentive logo" className="h-11 w-11 rounded-xl" />
                  <div>
                    <h3 className="font-display text-ink text-lg font-bold">
                      One workspace. Every device.
                    </h3>
                    <p className="text-ink-muted text-xs">
                      Designed for solo owners &amp; growing fleets
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="bg-surface-field border-edge rounded-2xl border p-4">
                    <Smartphone className="text-brand-accent mb-2 h-5 w-5" />
                    <p className="text-ink text-sm font-bold">Mobile-First</p>
                    <p className="text-ink-muted mt-1 text-xs leading-relaxed">
                      Handle handovers, returns, and reminders right from the shop floor on Android
                      &amp; iOS.
                    </p>
                  </div>
                  <div className="bg-surface-field border-edge rounded-2xl border p-4">
                    <Globe2 className="text-brand-accent mb-2 h-5 w-5" />
                    <p className="text-ink text-sm font-bold">Global Ready</p>
                    <p className="text-ink-muted mt-1 text-xs leading-relaxed">
                      Supports INR, USD, EUR, and GBP with 6 timezones and Light/Dark themes out of
                      the box.
                    </p>
                  </div>
                </div>
                <div className="pt-1">
                  <StoreBadges
                    size="sm"
                    location="about_page"
                    onOpenComingSoon={onOpenComingSoon}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Core Values */}
          <section className="border-edge bg-surface-alt border-y py-14 sm:py-20">
            <div className="mx-auto max-w-6xl px-4 sm:px-6">
              <div className="mx-auto mb-10 max-w-2xl text-center">
                <p className="text-brand dark:text-brand-accent mb-2 text-xs font-bold tracking-widest uppercase">
                  What Guides Us
                </p>
                <h2 className="font-display text-ink text-2xl font-bold tracking-tight sm:text-3xl">
                  Four principles behind every screen we design.
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {VALUES.map((val) => {
                  const Icon = val.icon;
                  return (
                    <div
                      key={val.title}
                      className="bg-surface border-edge rounded-2xl border p-5 shadow-xs"
                    >
                      <div className="bg-brand-tint text-brand mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="font-display text-ink text-base font-bold">{val.title}</h3>
                      <p className="text-ink-secondary mt-1.5 text-xs leading-relaxed">
                        {val.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Industries Served */}
          <section className="py-14 sm:py-20">
            <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
              <p className="text-brand dark:text-brand-accent mb-2 text-xs font-bold tracking-widest uppercase">
                Industries We Serve
              </p>
              <h2 className="font-display text-ink mb-6 text-2xl font-bold tracking-tight sm:text-3xl">
                Trusted across physical-asset rental verticals.
              </h2>
              <div className="flex flex-wrap justify-center gap-2.5">
                {INDUSTRIES.map((ind) => (
                  <Link
                    key={ind.id}
                    to="/#industries"
                    className="bg-surface border-edge hover:border-brand-accent text-ink rounded-full border px-4 py-2 text-xs font-semibold shadow-xs transition-colors sm:text-sm"
                  >
                    {ind.label}
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="pb-16 sm:pb-20">
            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              <div className="relative overflow-hidden rounded-3xl border border-[#2a2924] bg-gradient-to-br from-[#1f1f1c] via-[#151513] to-[#0e0e0d] px-6 py-12 text-center text-[#f5f4f0] shadow-xl sm:px-10">
                <div className="relative mx-auto max-w-xl space-y-5">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    Ready to see {BRAND_META.name} in action?
                  </h2>
                  <p className="text-sm text-[#c8c2b4]">
                    Start your 14-day free trial or talk directly with our team about your rental
                    setup.
                  </p>
                  <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
                    <Link
                      to={ROUTES.SIGNUP}
                      onClick={() => trackEvent('lp_cta_start_free_click', { location: 'about' })}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-6 py-3 text-sm font-bold text-[#111111] transition-colors hover:bg-[#e5c158] sm:w-auto"
                    >
                      Start Free Trial
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                    <Link
                      to={ROUTES.CONTACT}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/16 sm:w-auto"
                    >
                      Contact Our Team
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </PublicLayout>
  );
}
