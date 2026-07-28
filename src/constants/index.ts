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
  Available: { bg: 'bg-green-50', text: 'text-green-700', dot: 'bg-green-500' },
  Rented: { bg: 'bg-[#ffdfa0]', text: 'text-[#5c4300]', dot: 'bg-[#795900]' },
  Maintenance: { bg: 'bg-[#ffdad6]', text: 'text-[#93000a]', dot: 'bg-[#ba1a1a]' },
};

export const BOOKING_STATUS_STYLES: Record<
  string,
  { bg: string; text: string }
> = {
  'Ready for Pickup': { bg: 'bg-[#fff8e7]', text: 'text-[#735c00]' },
  'Overdue Payment': { bg: 'bg-[#ffdad6]', text: 'text-[#93000a]' },
  'Out for Delivery': { bg: 'bg-[#e8eeff]', text: 'text-[#1a43e5]' },
  Active: { bg: 'bg-blue-50', text: 'text-blue-700' },
  Completed: { bg: 'bg-green-50', text: 'text-green-700' },
  Cancelled: { bg: 'bg-gray-100', text: 'text-gray-500' },
};

export const CUSTOMER_TIER_STYLES: Record<string, { bg: string; text: string }> = {
  'VIP Gold': { bg: 'bg-[#ffe088]', text: 'text-[#554300]' },
  Premium: { bg: 'bg-[#e4e2e1]', text: 'text-[#1b1c1c]' },
  Standard: { bg: 'bg-[#f4f3f1]', text: 'text-[#5f5e5e]' },
};

export const PAYMENT_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  Paid: { bg: 'bg-green-50', text: 'text-green-700' },
  Pending: { bg: 'bg-[#fff8e7]', text: 'text-[#735c00]' },
  Overdue: { bg: 'bg-[#ffdad6]', text: 'text-[#93000a]' },
  Refunded: { bg: 'bg-blue-50', text: 'text-blue-600' },
  Partial: { bg: 'bg-orange-50', text: 'text-orange-700' },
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
