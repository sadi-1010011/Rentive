/**
 * Centralized application constants.
 */

// ─── Route Paths ────────────────────────────────────────────────────────────────

export const ROUTES = {
  LOGIN: '/login',
  DASHBOARD: '/dashboard',
  INVENTORY: '/inventory',
  INVENTORY_NEW: '/inventory/new',
  INVENTORY_DETAIL: '/inventory/:id',
  CATEGORIES: '/categories',
  BOOKINGS: '/bookings',
  BOOKINGS_NEW: '/bookings/new',
  BOOKINGS_DETAIL: '/bookings/:id',
  CUSTOMERS: '/customers',
  CUSTOMERS_DETAIL: '/customers/:id',
  PAYMENTS: '/payments',
  ANALYTICS: '/analytics',
  PROFILE: '/profile',
} as const;

// ─── Financial ──────────────────────────────────────────────────────────────────

export const TAX_RATE = 0.085;
export const DELIVERY_FEE = 50;
export const SECURITY_DEPOSIT = 500;
export const CURRENCY_SYMBOL = '₹';

export const INSURANCE_RATES: Record<string, number> = {
  Premium: 25,
  Basic: 10,
  None: 0,
};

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

// ─── Local Storage Keys ─────────────────────────────────────────────────────────

export const STORAGE_KEYS = {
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

// ─── Pagination ─────────────────────────────────────────────────────────────────

export const DEFAULT_PAGE_SIZE = 12;

// ─── Default Placeholder Image ──────────────────────────────────────────────────

export const DEFAULT_ASSET_IMAGE =
  'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&q=80';

export const DEFAULT_AVATAR =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDZ-QNSbU7zsrjDUfOIDTLY8PKHHR_Ugng3szzCxAmrc_H0Zp-3bUU4YpgNo4XEY3pByPzrR7jGjmyBIJoG0Fvm0JTZrvFsgyc-bhYbCz-3obwRMeX5gUDNPBat18xytZudURSNUg9WYwLCgEMYHiwAXn3Z2qRPoswVv5hzT4k59d0O3vT8URLtyoucfikm0ezq8-ESsB18MXvB6VjESHH9gadfWECpElTL9CO2QL7aYbubQRy1INc9';
