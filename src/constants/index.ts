/**
 * Centralized application constants.
 */

// ─── Route Paths ────────────────────────────────────────────────────────────────

export const ROUTES = {
  LANDING: '/',
  ABOUT: '/about',
  CONTACT: '/contact',
  LOGIN: '/login',
  SIGNUP: '/signup',
  VERIFY_EMAIL: '/verify-email',
  AUTH_CALLBACK: '/auth/callback',
  RESET_PASSWORD: '/reset-password',
  PRIVACY: '/privacy',
  TERMS: '/terms',
  PUBLIC_INVOICE: '/i/:token',
  DASHBOARD: '/dashboard',
  INVENTORY: '/inventory',
  INVENTORY_ASSET_DETAIL: '/inventory/asset/:assetId',
  MAINTENANCE: '/maintenance',
  CATEGORIES: '/categories',
  CUSTOMERS: '/customers',
  CUSTOMER_DETAIL: '/customers/:customerId',
  BOOKINGS: '/bookings',
  ANALYTICS: '/analytics',
  CALENDAR: '/calendar',
  NOTIFICATIONS: '/notifications',
  PROFILE: '/profile',
} as const;

export function getAssetDetailsRoute(assetId: string): string {
  return `/inventory/asset/${assetId}`;
}

export function getCustomerDetailsRoute(customerId: string): string {
  return `/customers/${customerId}`;
}

export function getPublicInvoiceRoute(token: string): string {
  return `/i/${token}`;
}

// ─── Financial ──────────────────────────────────────────────────────────────────

export const TAX_RATE = 0.085;
export const DELIVERY_FEE = 50;
export const SECURITY_DEPOSIT = 500;
export const CURRENCY_SYMBOL = '₹';
export const DEFAULT_REPLACEMENT_MULTIPLIER = 20;

export const INSURANCE_RATES: Record<'Premium' | 'Basic' | 'None', number> = {
  Premium: 25,
  Basic: 10,
  None: 0,
};

// ─── Booking Schedule & Late Fee Policy Defaults ────────────────────────────────

export const DEFAULT_HANDOVER_HOUR = 10;
export const DEFAULT_HANDOVER_MINUTE = 0;
export const DEFAULT_RETURN_HOUR = 12; // 12:00 PM local canonical return time
export const DEFAULT_RETURN_MINUTE = 0;
export const LATE_FEE_GRACE_MINUTES = 60;
export const LATE_FEE_MODE = 'hourly_prorated' as const;

// ─── Profile & Onboarding Option Lists ──────────────────────────────────────────

export const CURRENCY_OPTIONS = [
  { value: 'INR', label: 'INR (₹) - Indian Rupee' },
  { value: 'EUR', label: 'EUR (€) - Euro' },
  { value: 'GBP', label: 'GBP (£) - British Pound' },
  { value: 'USD', label: 'USD ($) - US Dollar' },
] as const;

export const TIMEZONE_OPTIONS = [
  { value: 'IST', label: 'IST - Kolkata (UTC +5:30)' },
  { value: 'GMT', label: 'GMT - London (UTC +0)' },
  { value: 'GST', label: 'GST - Dubai (UTC +4)' },
  { value: 'SGT', label: 'SGT - Singapore (UTC +8)' },
  { value: 'EST', label: 'EST - New York (UTC -5)' },
  { value: 'PST', label: 'PST - Los Angeles (UTC -8)' },
] as const;

export const INDUSTRY_OPTIONS = [
  { value: 'Gaming & Tech', label: 'Gaming & Tech' },
  { value: 'Audio & Visual', label: 'Audio & Visual' },
  { value: 'Properties & Real Estate', label: 'Properties & Real Estate' },
  { value: 'Vehicles', label: 'Vehicles' },
  { value: 'Other', label: 'Other' },
] as const;

export const DEFAULT_USER_NOTIFICATION_PREFS = {
  smsAlerts: true,
  emailAlerts: true,
  lowInventory: true,
  weeklyReports: false,
} as const;

// ─── Status Colors ──────────────────────────────────────────────────────────────

export const ASSET_STATUS_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  Available: {
    bg: 'bg-green-50 dark:bg-green-950/60',
    text: 'text-green-700 dark:text-green-300',
    dot: 'bg-green-500',
  },
  Rented: {
    bg: 'bg-[#ffdfa0] dark:bg-amber-950/60',
    text: 'text-[#5c4300] dark:text-amber-300',
    dot: 'bg-[#795900] dark:bg-amber-400',
  },
  Maintenance: {
    bg: 'bg-[#ffdad6] dark:bg-red-950/60',
    text: 'text-[#93000a] dark:text-red-300',
    dot: 'bg-danger dark:bg-red-400',
  },
  Archived: {
    bg: 'bg-gray-100 dark:bg-stone-800',
    text: 'text-gray-600 dark:text-stone-400',
    dot: 'bg-gray-400 dark:bg-stone-500',
  },
};

export const BOOKING_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Upcoming: {
    bg: 'bg-brand-tint dark:bg-amber-950/60',
    text: 'text-brand dark:text-amber-300',
  },
  'Ready for Pickup': {
    bg: 'bg-brand-tint dark:bg-amber-950/60',
    text: 'text-brand dark:text-amber-300',
  },
  'Overdue Payment': {
    bg: 'bg-[#ffdad6] dark:bg-red-950/60',
    text: 'text-[#93000a] dark:text-red-300',
  },
  Overdue: {
    bg: 'bg-[#ffdad6] dark:bg-red-950/60',
    text: 'text-[#93000a] dark:text-red-300',
  },
  'Out for Delivery': {
    bg: 'bg-[#e8eeff] dark:bg-blue-950/60',
    text: 'text-[#1a43e5] dark:text-blue-300',
  },
  Active: { bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-700 dark:text-blue-300' },
  Completed: { bg: 'bg-green-50 dark:bg-green-950/60', text: 'text-green-700 dark:text-green-300' },
  Cancelled: { bg: 'bg-gray-100 dark:bg-stone-800', text: 'text-gray-500 dark:text-stone-400' },
  Draft: {
    bg: 'bg-surface-muted dark:bg-stone-800',
    text: 'text-ink-secondary dark:text-stone-300',
  },
};

export const CUSTOMER_TIER_STYLES: Record<string, { bg: string; text: string }> = {
  'VIP Gold': {
    bg: 'bg-[#ffe088] dark:bg-amber-950/70',
    text: 'text-[#554300] dark:text-amber-200',
  },
  Premium: { bg: 'bg-[#e4e2e1] dark:bg-stone-800', text: 'text-[#1b1c1c] dark:text-stone-200' },
  Standard: {
    bg: 'bg-surface-muted dark:bg-stone-800/80',
    text: 'text-ink-subtle dark:text-stone-300',
  },
};

export const KYC_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Verified: {
    bg: 'bg-green-50 dark:bg-green-950/60',
    text: 'text-green-700 dark:text-green-300',
  },
  Pending: {
    bg: 'bg-brand-tint dark:bg-amber-950/60',
    text: 'text-brand dark:text-amber-300',
  },
  Rejected: {
    bg: 'bg-[#ffdad6] dark:bg-red-950/60',
    text: 'text-[#93000a] dark:text-red-300',
  },
};

export const PAYMENT_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Paid: { bg: 'bg-green-50 dark:bg-green-950/60', text: 'text-green-700 dark:text-green-300' },
  Pending: { bg: 'bg-brand-tint dark:bg-amber-950/60', text: 'text-brand dark:text-amber-300' },
  Overdue: { bg: 'bg-[#ffdad6] dark:bg-red-950/60', text: 'text-[#93000a] dark:text-red-300' },
  Refunded: { bg: 'bg-blue-50 dark:bg-blue-950/60', text: 'text-blue-600 dark:text-blue-300' },
  Partial: {
    bg: 'bg-orange-50 dark:bg-orange-950/60',
    text: 'text-orange-700 dark:text-orange-300',
  },
};

// ─── Local / Session Storage Keys ───────────────────────────────────────────────

export const STORAGE_KEYS = {
  THEME: 'rentive-theme',
  SPLASH_SEEN: 'rentive_splash_seen',
  ASSETS: 'rentive_assets',
  BOOKINGS: 'rentive_bookings',
  CUSTOMERS: 'rentive_customers',
  CATEGORIES: 'rentive_categories',
  PAYMENTS: 'rentive_payments',
  MAINTENANCE_LOGS: 'rentive_maintenance_logs',
  NOTIFICATIONS: 'rentive_notifications',
  AUTH_USER: 'rentive_auth_user',
  AUTH_SESSION: 'rentive_auth_session',
  USER_PROFILE: 'rentive_user_profile',
  SEEDED: 'rentive_seeded',
} as const;

// ─── Auth Timing ────────────────────────────────────────────────────────────────

export const AUTH_LINK_EXPIRY_SECONDS = 3600; // Matches Supabase default (1 hour)
export const AUTH_RESEND_COOLDOWN_SECONDS = 60;

// ─── Pagination ─────────────────────────────────────────────────────────────────

export const DEFAULT_PAGE_SIZE = 12;

// ─── Default Placeholder Images & Support ───────────────────────────────────────

export const SITE_URL = 'https://rentive-phi.vercel.app';

export const DEFAULT_ASSET_IMAGE = '/default-asset.svg';

export const DEFAULT_AVATAR = '/default-avatar.svg';

export const SUPPORT_CONTACT = {
  email: 'rentive.hub@gmail.com',
  phone: '+91 6238998062',
  rawPhone: '6238998062',
  whatsappDigits: '916238998062',
  whatsappUrl:
    'https://wa.me/916238998062?text=Hi%20Rentive%20team%2C%20I%27d%20like%20to%20learn%20more%20about%20Rentive.',
  telUrl: 'tel:+916238998062',
  mailtoUrl: 'mailto:rentive.hub@gmail.com',
} as const;
