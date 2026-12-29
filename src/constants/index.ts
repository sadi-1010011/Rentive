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
  REFUND: '/refund',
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
  SETTINGS: '/settings',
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
  { value: 'Asia/Kolkata', label: 'IST - Kolkata (Asia/Kolkata, UTC +5:30)' },
  { value: 'Europe/London', label: 'London (Europe/London)' },
  { value: 'Asia/Dubai', label: 'Dubai (Asia/Dubai, UTC +4)' },
  { value: 'Asia/Singapore', label: 'Singapore (Asia/Singapore, UTC +8)' },
  { value: 'America/New_York', label: 'New York (America/New_York)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (America/Los_Angeles)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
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

export type StatusIconName =
  | 'check'
  | 'calendar'
  | 'handover'
  | 'truck'
  | 'clock'
  | 'alert'
  | 'alert-triangle'
  | 'wrench'
  | 'archive'
  | 'pencil'
  | 'package'
  | 'x'
  | 'info'
  | 'shield'
  | 'shield-check'
  | 'rotate-ccw'
  | 'crown'
  | 'sparkles'
  | 'user';

export interface StatusStyleEntry {
  bg: string;
  text: string;
  border: string;
  dot?: string;
  icon: StatusIconName;
}

export const ASSET_STATUS_STYLES: Record<string, StatusStyleEntry> = {
  Available: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    dot: 'bg-success',
    icon: 'check',
  },
  Reserved: {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    dot: 'bg-info',
    icon: 'calendar',
  },
  Rented: {
    bg: 'bg-brand-tint',
    text: 'text-brand-text',
    border: 'border-brand/30',
    dot: 'bg-brand',
    icon: 'handover',
  },
  'Due Today': {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    dot: 'bg-warning',
    icon: 'clock',
  },
  Overdue: {
    bg: 'bg-danger-tint',
    text: 'text-danger',
    border: 'border-danger-border',
    dot: 'bg-danger',
    icon: 'alert',
  },
  Maintenance: {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    dot: 'bg-warning',
    icon: 'wrench',
  },
  Damaged: {
    bg: 'bg-danger-tint',
    text: 'text-danger',
    border: 'border-danger-border',
    dot: 'bg-danger',
    icon: 'alert-triangle',
  },
  Archived: {
    bg: 'bg-neutral-status-tint',
    text: 'text-neutral-status',
    border: 'border-neutral-status-border',
    dot: 'bg-neutral-status',
    icon: 'archive',
  },
};

export const BOOKING_STATUS_STYLES: Record<string, StatusStyleEntry> = {
  Draft: {
    bg: 'bg-neutral-status-tint',
    text: 'text-neutral-status',
    border: 'border-neutral-status-border',
    icon: 'pencil',
  },
  Upcoming: {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    icon: 'calendar',
  },
  Reserved: {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    icon: 'calendar',
  },
  'Ready for Pickup': {
    bg: 'bg-accent-tint',
    text: 'text-accent',
    border: 'border-accent/30',
    icon: 'package',
  },
  'Out for Delivery': {
    bg: 'bg-brand-tint',
    text: 'text-brand-text',
    border: 'border-brand/30',
    icon: 'truck',
  },
  Active: {
    bg: 'bg-brand-tint',
    text: 'text-brand-text',
    border: 'border-brand/30',
    icon: 'handover',
  },
  'Due Soon': {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
  'Overdue Payment': {
    bg: 'bg-danger-tint',
    text: 'text-danger',
    border: 'border-danger-border',
    icon: 'alert',
  },
  Overdue: {
    bg: 'bg-danger-tint',
    text: 'text-danger',
    border: 'border-danger-border',
    icon: 'alert',
  },
  Completed: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    icon: 'check',
  },
  Returned: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    icon: 'check',
  },
  Cancelled: {
    bg: 'bg-neutral-status-tint',
    text: 'text-neutral-status',
    border: 'border-neutral-status-border',
    icon: 'x',
  },
};

export const CUSTOMER_TIER_STYLES: Record<string, StatusStyleEntry> = {
  'VIP Gold': {
    bg: 'bg-accent-tint',
    text: 'text-accent',
    border: 'border-accent/35',
    icon: 'crown',
  },
  Premium: {
    bg: 'bg-brand-tint',
    text: 'text-brand-text',
    border: 'border-brand/30',
    icon: 'sparkles',
  },
  Standard: {
    bg: 'bg-neutral-status-tint',
    text: 'text-neutral-status',
    border: 'border-neutral-status-border',
    icon: 'user',
  },
};

export const KYC_STATUS_STYLES: Record<string, StatusStyleEntry> = {
  Verified: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    icon: 'check',
  },
  Pending: {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
  Rejected: {
    bg: 'bg-danger-tint',
    text: 'text-danger',
    border: 'border-danger-border',
    icon: 'x',
  },
};

export const PAYMENT_STATUS_STYLES: Record<string, StatusStyleEntry> = {
  Paid: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    icon: 'check',
  },
  Settled: {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    icon: 'check',
  },
  'Advance Received': {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    icon: 'info',
  },
  Partial: {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
  'Partially Paid': {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
  Pending: {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
  'Balance Due': {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
  Overdue: {
    bg: 'bg-danger-tint',
    text: 'text-danger',
    border: 'border-danger-border',
    icon: 'alert',
  },
  Refunded: {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    icon: 'rotate-ccw',
  },
  'Deposit Held': {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    icon: 'shield',
  },
  'Deposit Refundable': {
    bg: 'bg-success-tint',
    text: 'text-success',
    border: 'border-success-border',
    icon: 'shield-check',
  },
  'Deposit Applied': {
    bg: 'bg-info-tint',
    text: 'text-info',
    border: 'border-info-border',
    icon: 'info',
  },
  'Damage Fee': {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'alert-triangle',
  },
  'Late Fee': {
    bg: 'bg-warning-tint',
    text: 'text-warning',
    border: 'border-warning-border',
    icon: 'clock',
  },
};

// ─── Local / Session Storage Keys ───────────────────────────────────────────────

export const STORAGE_KEYS = {
  THEME: 'rentive-theme',
  BILLING_CYCLE: 'rentive_billing_cycle',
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
