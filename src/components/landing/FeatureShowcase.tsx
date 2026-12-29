import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  CalendarCheck2,
  CalendarDays,
  Check,
  Crown,
  FileText,
  MessageCircle,
  Package,
  QrCode,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { trackEvent } from '@/lib/analytics';
import { EASE_OUT_EXPO, SPRING_SNAPPY, scrollRevealVariants, VIEWPORT_ONCE } from '@/lib/motion';

type FeatureTabId = 'bookings' | 'inventory' | 'invoices' | 'analytics';

interface FeatureTab {
  id: FeatureTabId;
  label: string;
  icon: typeof CalendarCheck2;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
}

const FEATURE_TABS: FeatureTab[] = [
  {
    id: 'bookings',
    label: 'Bookings & Deposits',
    icon: CalendarCheck2,
    eyebrow: '4-Step Booking Wizard',
    title: 'From draft quote to handover in 4 guided steps.',
    description:
      'Pick a customer, add single or multiple assets, choose pickup or delivery, apply protection plans or discounts, and track advance vs. refundable deposits automatically.',
    bullets: [
      'Real-time status flow: Draft → Upcoming → Active → Completed',
      'Built-in advance payment & security deposit math',
      'In-app overdue payment & return alerts',
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory & QR',
    icon: Package,
    eyebrow: 'Date-Overlap Protection',
    title: 'Know what is free, rented, or under repair at a glance.',
    description:
      'Organize assets into categories with SKUs, daily rates, replacement values, and health scores. Check date-range availability before confirming or scan QR codes at the counter.',
    bullets: [
      'Date-overlap checks to help prevent double-bookings',
      'QR code scanning for counter lookup & checkout',
      'Availability, Rented & Maintenance live health tracking',
    ],
  },
  {
    id: 'invoices',
    label: 'Invoices & WhatsApp',
    icon: FileText,
    eyebrow: 'Billing & Client Sharing',
    title: 'Generate GST-ready PDF invoices & share updates on WhatsApp.',
    description:
      'Give every client a clear billing experience. Generate itemized PDF invoices and open pre-filled confirmations, receipts, and return messages directly in WhatsApp (automated WhatsApp API is not live yet).',
    bullets: [
      'Itemized GST-ready PDF invoices with taxes & discounts',
      'One-tap pre-filled WhatsApp sharing links',
      'Clear breakdown of advance paid & pending balance due',
    ],
  },
  {
    id: 'analytics',
    label: 'Revenue & Yield',
    icon: BarChart3,
    eyebrow: 'Executive Reporting',
    title: 'Spot your top-earning gear and cut dead inventory.',
    description:
      'Monitor 7-day, 30-day, and YTD revenue timelines, month-over-month growth, payment method splits, and per-asset yield leaderboards — exportable to CSV anytime.',
    bullets: [
      'Revenue timeline & MoM growth visual charts',
      'Payment method split: Cash, UPI, Card & Bank',
      'One-click CSV export for accounting & planning',
    ],
  },
];

function BookingMockup() {
  return (
    <div className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-lg sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-ink-muted font-mono text-[10px] font-semibold uppercase">
            Sample Preview · #RN-1048
          </p>
          <p className="font-display text-ink truncate text-base font-bold">Vikram Nair (Sample)</p>
        </div>
        <span className="bg-brand-tint text-brand shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold">
          Ready for Pickup
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-center text-[10px] font-bold sm:grid-cols-4">
        {['Customer', 'Items', 'Details', 'Review'].map((step, i) => (
          <div
            key={step}
            className={`truncate rounded-lg px-1 py-1.5 ${
              i <= 3 ? 'bg-brand text-brand-contrast' : 'bg-surface-muted text-ink-muted'
            }`}
          >
            {step}
          </div>
        ))}
      </div>

      <div className="bg-surface-field border-edge space-y-2.5 rounded-xl border p-4 text-xs">
        <div className="flex justify-between">
          <span className="text-ink-secondary">Sony FX3 Cinema Kit (3 days)</span>
          <span className="text-ink tabular-nums font-semibold">₹12,000</span>
        </div>
        <div className="flex justify-between">
          <span className="text-ink-secondary">Premium Protection Plan</span>
          <span className="text-ink tabular-nums font-semibold">₹750</span>
        </div>
        <div className="flex justify-between">
          <span className="text-ink-secondary">GST (18%)</span>
          <span className="text-ink tabular-nums font-semibold">₹2,295</span>
        </div>
        <div className="border-edge flex justify-between border-t pt-2.5 text-sm font-bold">
          <span className="text-ink">Total Invoice</span>
          <span className="text-brand tabular-nums">₹15,045</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-ink-muted">Advance Paid (UPI)</span>
          <span className="text-success tabular-nums font-semibold">-₹5,000</span>
        </div>
        <div className="flex justify-between text-[11px]">
          <span className="text-ink-muted">Refundable Deposit Held</span>
          <span className="text-ink tabular-nums font-semibold">₹10,000</span>
        </div>
      </div>
    </div>
  );
}

function InventoryMockup() {
  const items = [
    { name: 'Sony A7 IV Body', sku: 'CAM-A74-01', rate: '₹2,200/d', status: 'Available' },
    { name: 'DJ Mavic 3 Pro', sku: 'DRN-M3P-04', rate: '₹3,500/d', status: 'Rented' },
    { name: 'Godox SL60W Pair', sku: 'LGT-G60-02', rate: '₹950/d', status: 'Maintenance' },
  ];

  return (
    <div className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-lg sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="bg-surface-field border-edge flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 py-2 text-xs">
          <CalendarDays className="text-brand-text h-4 w-4 shrink-0" />
          <span className="text-ink truncate font-medium">Check Dates: Dec 21 – Dec 24</span>
        </div>
        <div className="bg-brand text-brand-contrast flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
          <QrCode className="h-4.5 w-4.5" />
        </div>
      </div>

      <div className="space-y-2.5">
        {items.map((item) => (
          <div
            key={item.sku}
            className="bg-surface-field border-edge flex items-center justify-between gap-2 rounded-xl border p-3"
          >
            <div className="min-w-0">
              <p className="text-ink truncate text-xs font-bold">{item.name}</p>
              <p className="text-ink-muted truncate font-mono text-[10px]">
                {item.sku} · <span className="font-sans font-semibold">{item.rate}</span>
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-bold ${
                item.status === 'Available'
                  ? 'bg-success-tint text-success border-success-border'
                  : item.status === 'Rented'
                    ? 'bg-brand-tint text-brand-text border-brand/30'
                    : 'bg-warning-tint text-warning border-warning-border'
              }`}
            >
              {item.status}
            </span>
          </div>
        ))}
      </div>

      <div className="bg-brand-tint/70 border-edge flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[11px] font-medium">
        <ShieldCheck className="text-brand h-4 w-4 shrink-0" />
        <span className="text-ink">
          2 overlapping bookings automatically blocked for Dec 21–24.
        </span>
      </div>
    </div>
  );
}

function InvoicesMockup() {
  return (
    <div className="bg-surface border-edge space-y-4 rounded-2xl border p-4 shadow-lg sm:p-6">
      <div className="border-edge flex items-start justify-between gap-2 border-b pb-3.5">
        <div className="min-w-0">
          <p className="font-display text-brand truncate text-base font-bold">
            Lumiere Rentals (Sample)
          </p>
          <p className="text-ink-muted text-[10.5px]">Sample GST-Ready Rental Invoice</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-ink font-mono text-xs font-bold">INV-2026-084</p>
          <p className="text-success text-[10.5px] font-semibold">PDF Generated</p>
        </div>
      </div>

      <div className="bg-surface-field border-edge rounded-xl border p-3.5 text-xs">
        <div className="mb-2 flex justify-between gap-2 font-semibold">
          <span className="text-ink min-w-0 truncate">Billed to: Ananya Rao</span>
          <span className="text-brand shrink-0 tabular-nums">₹8,490</span>
        </div>
        <p className="text-ink-muted text-[11px]">
          Includes rental subtotal, GST breakdown, refundable deposit receipt, and balance due.
        </p>
      </div>

      <div className="border-success-border bg-success-tint rounded-xl border p-3.5">
        <div className="text-success mb-1.5 flex items-center gap-2 text-xs font-bold">
          <MessageCircle className="h-4 w-4" />
          WhatsApp Confirmation &amp; Reminder
        </div>
        <p className="text-ink-secondary text-[11px] leading-relaxed">
          &ldquo;Hi Ananya, your booking #INV-2026-084 is confirmed for Dec 21–23. Invoice link
          included below. Balance due on pickup: ₹3,490.&rdquo;
        </p>
      </div>
    </div>
  );
}

function AnalyticsMockup() {
  const bars = [
    { label: 'Jul', pct: 46 },
    { label: 'Aug', pct: 62 },
    { label: 'Sep', pct: 54 },
    { label: 'Oct', pct: 78 },
    { label: 'Nov', pct: 86 },
    { label: 'Dec', pct: 100 },
  ];

  return (
    <div className="bg-surface border-edge space-y-5 rounded-2xl border p-4 shadow-lg sm:p-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="bg-surface-field border-edge rounded-xl border p-3.5">
          <p className="text-ink-muted text-[10px] font-semibold uppercase">Sample YTD Revenue</p>
          <p className="font-display text-ink tabular-nums mt-1 text-xl font-bold">₹54.1L</p>
          <p className="text-success text-[10.5px] font-semibold">+41.6% YoY (sample)</p>
        </div>
        <div className="bg-surface-field border-edge rounded-xl border p-3.5">
          <p className="text-ink-muted text-[10px] font-semibold uppercase">Sample Payment Split</p>
          <p className="font-display text-ink mt-1 text-xl font-bold">UPI · 64%</p>
          <p className="text-ink-muted text-[10.5px]">Card 21% · Cash 15%</p>
        </div>
      </div>

      <div>
        <p className="text-ink-muted mb-3 text-[11px] font-semibold">Sample Monthly Revenue Trend</p>
        <div className="flex h-36 items-end justify-between gap-2.5">
          {bars.map((bar) => (
            <div key={bar.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <div className="flex w-full flex-1 items-end">
                <div
                  className="bg-brand w-full rounded-t-lg transition-all duration-500"
                  style={{ height: `${bar.pct}%` }}
                />
              </div>
              <span className="text-ink-muted shrink-0 text-[10px] font-medium">{bar.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const BENTO_EXTRAS = [
  {
    icon: CalendarDays,
    title: 'Visual Calendar',
    desc: 'Monthly schedule grid showing every handover, delivery, and return with day-level actions.',
  },
  {
    icon: Wrench,
    title: 'Maintenance Logs',
    desc: 'Track repair schedules, technicians, service costs, and asset health scores in one place.',
  },
  {
    icon: Crown,
    title: 'VIP Customer Tiers',
    desc: 'Classify clients as Standard, Premium, or VIP Gold with full booking and contact history.',
  },
  {
    icon: Bell,
    title: 'Smart Alerts',
    desc: 'Persistent unread center flagging overdue payments, upcoming pickups, and service tasks.',
  },
] as const;

export function FeatureShowcase() {
  const [activeTab, setActiveTab] = useState<FeatureTabId>('bookings');
  const current = FEATURE_TABS.find((t) => t.id === activeTab) ?? FEATURE_TABS[0];

  const handleTab = (id: FeatureTabId) => {
    setActiveTab(id);
    trackEvent('lp_feature_tab_select', { tab: id });
  };

  return (
    <section id="features" className="py-16 sm:py-18 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <motion.div
          variants={scrollRevealVariants}
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT_ONCE}
          className="mx-auto mb-10 max-w-2xl text-center"
        >
          <p className="text-brand-text mb-2 text-xs font-bold tracking-widest uppercase">
            Everything Built In
          </p>
          <h2 className="font-display text-ink text-3xl font-bold tracking-tight sm:text-[2rem] lg:text-[2.15rem]">
            Every workflow a rental business runs daily.
          </h2>
          <p className="text-ink-secondary mt-3 text-sm sm:text-base">
            Designed around how real counters, studios, and fleets operate — fast on mobile, deep on
            desktop.
          </p>
        </motion.div>

        {/* Animated Segmented Tabs */}
        <div className="no-scrollbar mb-8 flex gap-2 overflow-x-auto pb-1 sm:justify-center">
          {FEATURE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTab(tab.id)}
                className={`relative flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-brand/30 text-brand-contrast'
                    : 'border-edge bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="featureShowcaseTab"
                    transition={SPRING_SNAPPY}
                    className="bg-brand absolute inset-0 rounded-xl shadow-sm"
                  />
                )}
                <Icon className="relative z-10 h-4 w-4" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Split Panel */}
        <div className="bg-surface-alt border-edge rounded-3xl border p-4 sm:p-8 lg:p-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
              className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12"
            >
              <div className="space-y-5 lg:col-span-6">
                <span className="bg-brand-tint text-brand inline-block rounded-full px-3 py-1 text-xs font-bold">
                  {current.eyebrow}
                </span>
                <h3 className="font-display text-ink text-2xl font-bold tracking-tight sm:text-3xl">
                  {current.title}
                </h3>
                <p className="text-ink-secondary text-sm leading-relaxed sm:text-base">
                  {current.description}
                </p>
                <ul className="space-y-3 pt-1">
                  {current.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="text-ink flex items-start gap-2.5 text-sm font-medium"
                    >
                      <span className="bg-brand-tint text-brand mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="lg:col-span-6">
                {current.id === 'bookings' && <BookingMockup />}
                {current.id === 'inventory' && <InventoryMockup />}
                {current.id === 'invoices' && <InvoicesMockup />}
                {current.id === 'analytics' && <AnalyticsMockup />}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Supporting 4-Card Bento Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {BENTO_EXTRAS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="bg-surface border-edge hover:border-edge-strong rounded-2xl border p-5 transition-colors"
              >
                <div className="bg-brand-tint text-brand mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl">
                  <Icon className="h-5 w-5" />
                </div>
                <h4 className="font-display text-ink text-base font-bold">{item.title}</h4>
                <p className="text-ink-secondary mt-1.5 text-xs leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
