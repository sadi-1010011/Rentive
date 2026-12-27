import { SUPPORT_CONTACT } from '@/constants';

/**
 * Centralized marketing configuration.
 * Update app store links or contact details in one place and all landing/legal pages stay in sync.
 */

export { SUPPORT_CONTACT };

export const APP_DOWNLOAD_LINKS: {
  android: string | null;
  ios: string | null;
} = {
  android: null, // Paste Google Play Store URL when live
  ios: null, // Paste Apple App Store URL when live
};

export const BRAND_META = {
  name: 'Rentive',
  tagline: 'Rental Operations Platform',
  year: new Date().getFullYear(),
} as const;

export type PricingCurrency = 'INR' | 'USD' | 'EUR' | 'GBP';

export const PRICING_CURRENCY_META: Record<
  PricingCurrency,
  { symbol: string; label: string; locale: string }
> = {
  INR: { symbol: '₹', label: 'INR (₹)', locale: 'en-IN' },
  USD: { symbol: '$', label: 'USD ($)', locale: 'en-US' },
  EUR: { symbol: '€', label: 'EUR (€)', locale: 'en-IE' },
  GBP: { symbol: '£', label: 'GBP (£)', locale: 'en-GB' },
};

export interface PricingTier {
  id: 'starter' | 'growth' | 'business';
  name: string;
  tagline: string;
  highlighted?: boolean;
  badge?: string;
  monthly: Record<PricingCurrency, number>;
  annualMonthly: Record<PricingCurrency, number>;
  limits: string[];
  features: string[];
  ctaLabel: string;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: 'For solo rental operators retiring notebooks & spreadsheets.',
    monthly: { INR: 999, USD: 15, EUR: 14, GBP: 12 },
    annualMonthly: { INR: 799, USD: 12, EUR: 11, GBP: 10 },
    limits: [
      'Up to 150 active assets',
      'Standard booking & draft workflows',
      'Installable Web App (desktop & mobile)',
    ],
    features: [
      'Date-overlap & maintenance availability checks',
      '4-step booking & deposit calculator',
      'Branded GST-ready PDF invoices',
      'One-tap manual WhatsApp message sharing',
      'QR code scanning & SKU lookup',
      'Light & Dark mode + multi-currency',
    ],
    ctaLabel: 'Start 14-Day Free Trial',
  },
  {
    id: 'growth',
    name: 'Growth',
    tagline: 'For busy rental houses tracking yield, maintenance, and VIPs.',
    highlighted: true,
    badge: 'Most Popular',
    monthly: { INR: 2499, USD: 35, EUR: 32, GBP: 29 },
    annualMonthly: { INR: 1999, USD: 28, EUR: 26, GBP: 23 },
    limits: [
      'Up to 1,000 active assets',
      'Email & WhatsApp support',
      'Installable Web App (desktop & mobile)',
    ],
    features: [
      'Everything in Starter, plus:',
      'Revenue timeline & MoM growth analytics',
      'Top-yielding asset fleet leaderboard',
      'Payment method breakdown (UPI, Card, Cash, Bank)',
      'Maintenance schedules & repair cost logs',
      'Customer tiers (Standard, Premium, VIP Gold)',
      'One-click CSV analytics & report exports',
    ],
    ctaLabel: 'Start 14-Day Free Trial',
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'For high-volume fleets needing expanded scale and onboarding help.',
    monthly: { INR: 4999, USD: 69, EUR: 64, GBP: 55 },
    annualMonthly: { INR: 3999, USD: 55, EUR: 51, GBP: 44 },
    limits: [
      'No fixed asset cap (subject to fair-use)',
      'Guided onboarding assistance',
      'Installable Web App (desktop & mobile)',
    ],
    features: [
      'Everything in Growth, plus:',
      'Custom invoice branding & tax presets',
      'Assisted bulk inventory import',
      'One-tap manual WhatsApp sharing (automated API not yet available)',
      'In-app overdue payment & return alerts',
      'Direct phone & WhatsApp support line',
    ],
    ctaLabel: 'Start 14-Day Free Trial',
  },
];

export const COMPARISON_POINTS = {
  without: [
    'Juggling notebooks, Excel sheets, and buried WhatsApp chats',
    'Risking accidental double-bookings on peak weekend dates',
    'Forgetting pending balance rent or refundable deposits',
    'Typing manual bills that look inconsistent to high-value clients',
    'Limited visibility into which items actually earn revenue',
  ],
  with: [
    'One unified web workspace for desktop & mobile browsers',
    'Date-overlap & maintenance checks before confirming bookings',
    'Auto-calculated subtotals, protection plans, advances & deposits',
    'GST-ready PDF invoices & one-tap WhatsApp sharing links',
    'Real-time utilization rates, maintenance logs & yield analytics',
  ],
} as const;

export interface IndustryItem {
  id: string;
  label: string;
  headline: string;
  description: string;
  examples: string[];
  wins: string[];
}

export const INDUSTRIES: IndustryItem[] = [
  {
    id: 'camera-av',
    label: 'Cameras & A/V',
    headline: 'Keep every cinema kit booked, insured, and accounted for.',
    description:
      'Track bodies, lenses, lighting rigs, and sound kits by SKU or QR scan with instant availability checks between back-to-back shoots.',
    examples: ['DSLR & Cinema Cameras', 'Lenses & Gimbals', 'Studio Lights & Mics'],
    wins: [
      'QR scan checkouts & fast counter handovers',
      'Protection plan tiers & refundable security deposits',
      'Repair & calibration logs per serial number',
    ],
  },
  {
    id: 'gaming-tech',
    label: 'Gaming & Tech',
    headline: 'Turn high-demand gadgets into predictable recurring revenue.',
    description:
      'From weekend console rentals to corporate laptop deployments, prevent overlaps and track exact earnings per unit.',
    examples: ['PS5 & VR Headsets', 'Laptops & Tablets', 'Projectors & Drones'],
    wins: [
      'See top-yielding consoles & accessories at a glance',
      'One-tap pre-filled WhatsApp return & payment messages',
      'VIP Gold tiers for repeat creators and gamers',
    ],
  },
  {
    id: 'vehicles',
    label: 'Vehicles & Mobility',
    headline: 'Manage pickups, returns, and service health without chaos.',
    description:
      'Stay ahead of scheduled maintenance, overdue payments, and daily handover agendas from your phone.',
    examples: ['Bikes & Scooters', 'Cars & SUVs', 'Touring & Camper Gear'],
    wins: [
      'Daily handover & return agenda with status updates',
      'Service schedules and maintenance cost tracking',
      'Itemized GST-ready PDF invoices on pickup',
    ],
  },
  {
    id: 'events',
    label: 'Events & Decor',
    headline: 'Coordinate peak-season events with fewer scheduling surprises.',
    description:
      'Bundle multiple items into a single event booking, track delivery vs. pickup logistics, and record advances upfront.',
    examples: ['Stage & Lighting Rigs', 'Furniture & Seating', 'Audio & Tents'],
    wins: [
      'Multi-asset bookings with delivery fee calculations',
      'Monthly visual calendar showing every event load-out',
      'Advance paid vs. pending balance tracked clearly',
    ],
  },
  {
    id: 'apparel',
    label: 'Apparel & Jewelry',
    headline: 'Run your boutique like a modern luxury concierge.',
    description:
      'Give every bridal outfit, tuxedo, and jewelry piece its own calendar, deposit record, and polished digital invoice.',
    examples: ['Bridal & Designer Wear', 'Fine Jewelry Sets', 'Tuxedos & Costumes'],
    wins: [
      'Concierge-grade aesthetic matching luxury clients',
      'Strict refundable deposit & discount tracking',
      'One-tap WhatsApp confirmation & fitting message links',
    ],
  },
  {
    id: 'tools',
    label: 'Tools & Equipment',
    headline: 'Track utilization and downtime across every heavy asset.',
    description:
      'Know what is on-site, what is available, and what is in the shop — with full service history and replacement value records.',
    examples: ['Generators & Compressors', 'Power Tools', 'Site Equipment'],
    wins: [
      'Asset health scores & pending repair alerts',
      'QR & SKU tracking for fast yard dispatch',
      'Revenue-per-asset reports exported to CSV',
    ],
  },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Does Rentive have Android and iOS apps?',
    answer:
      'Rentive works today as a mobile-friendly, installable Web App (PWA) you can use on any desktop or phone browser — and add right to your home screen. Native Android and iOS apps are coming soon; tap any store badge to join the early-link list and get notified when they launch.',
  },
  {
    question: 'How does Rentive help prevent double-bookings?',
    answer:
      'Whenever you check availability or build a booking, Rentive checks date overlaps across upcoming and active reservations as well as assets marked in maintenance — flagging conflicts before you confirm.',
  },
  {
    question: 'Can I send GST-ready PDF invoices and WhatsApp reminders?',
    answer:
      'Yes. Every booking generates an itemized PDF invoice covering daily rates, delivery fees, protection plans, discounts, taxes, advance paid, refundable security deposits, and pending balance. For GST split details (CGST/SGST/IGST), configure your shop state in settings once the updated invoicing release is live on your workspace. Today, WhatsApp messages open pre-filled in your own WhatsApp app in one tap (automated WhatsApp API sending is not live yet).',
  },
  {
    question: 'Which currencies and payment methods are supported?',
    answer:
      'Rentive supports INR (₹), USD ($), EUR (€), and GBP (£) across 6 timezones (IST, GMT, GST, SGT, EST, PST), with revenue tracking broken down across Cash, UPI, Card, and Bank transfers.',
  },
  {
    question: 'How does QR code scanning work?',
    answer:
      'Every asset carries a unique SKU/ID that pairs with Rentive’s quick QR scanner to jump straight to availability, rental history, maintenance logs, and checkout.',
  },
  {
    question: 'Is my customer and revenue data secure?',
    answer:
      'Rentive uses Supabase Authentication (email/password, Google, and GitHub sign-in) with PostgreSQL Row Level Security (RLS) so each workspace is isolated from others. You can export analytics reports to CSV and download PDF invoices anytime.',
  },
  {
    question: 'How do the free trial, cancellations, refunds, and data retention work?',
    answer:
      'Every plan starts with a 14-day free trial with no credit card required. You can cancel anytime, and cancellations take effect at the end of your current billing period. Subscription fees are non-refundable for partial billing periods except where required by law. After trial/subscription expiry or cancellation, account data is retained for 30 days so you can export or reactivate, then deleted or anonymised, unless a longer period is required for legal, tax, security or dispute purposes. You may request export or earlier deletion via support.',
  },
  {
    question: 'How can I reach support or request a walkthrough?',
    answer: `You can email our team anytime at ${SUPPORT_CONTACT.email}, call ${SUPPORT_CONTACT.phone}, or message us directly on WhatsApp using the link in the footer.`,
  },
];

export const HERO_REVENUE_DEMO = {
  today: { amount: '₹18,450', growth: '+14.2%', bookings: '6 handovers' },
  week: { amount: '₹1,24,800', growth: '+22.8%', bookings: '34 bookings' },
  month: { amount: '₹4,82,500', growth: '+18.4%', bookings: '128 bookings' },
  year: { amount: '₹54,10,000', growth: '+41.6%', bookings: '1,420 bookings' },
} as const;
