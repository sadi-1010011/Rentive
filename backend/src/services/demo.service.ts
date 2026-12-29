import crypto from 'node:crypto';
import type { Database } from '../types/database.types';
import { getShopDateKey, parseShopLocalToUtcIso } from '../utils/bookingTime';
import { HttpError } from '../utils/httpError';
import { getAdminClient, type TypedSupabaseClient } from './supabase';

export const DEMO_TIMEZONE = 'Asia/Kolkata' as const;

export const DEMO_TOKEN_PREFIX = 'rnt_demo.';
export const DEMO_TOKEN_SCOPE = 'demo_readonly' as const;
export const DEMO_TOKEN_TTL_SECONDS = 60 * 60; // 1 hour
export const DEMO_RESET_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
export const DEMO_MIN_SECRET_BYTES = 32;
export const DEMO_UNAVAILABLE_MESSAGE =
  'Demo workspace is temporarily unavailable. Please try again shortly or start a free trial.';

export const DEMO_BUSINESS_NAME = 'ShutterCraft Rentals (Demo)';
export const DEMO_SAMPLE_GSTIN = '32DEMOX0000D1Z5';
export const DEMO_BUSINESS_STATE = 'Kerala';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const CLOCK_SKEW_SECONDS = 60;
const STORAGE_BUCKETS = [
  'assets',
  'categories',
  'avatars',
  'customer-documents',
  'condition-photos',
] as const;

// Minimal valid 1x1 lossless WebP image used as a real placeholder in the demo condition-photos bucket.
const DEMO_PLACEHOLDER_WEBP_BUFFER = Buffer.from(
  'UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=',
  'base64',
);

export interface DemoTokenPayload {
  sub: string;
  iat: number;
  exp: number;
  scope: typeof DEMO_TOKEN_SCOPE;
}

export type DemoTokenVerifyResult =
  | { valid: true; payload: DemoTokenPayload }
  | { valid: false; reason: string };

export interface DemoSeedSummary {
  categories: number;
  assets: number;
  customers: number;
  bookings: number;
  payments: number;
  maintenanceLogs: number;
  notifications: number;
  conditionEvents?: number;
  conditionPhotos?: number;
  resetAt: string;
  settledShareToken: string;
}

export interface DemoSessionResponse {
  token: string;
  expiresAt: string;
  expiresIn: number;
  isDemo: true;
  readOnly: true;
}

/**
 * Constant-time secret comparison using fixed-length SHA-256 digests so
 * secret length is never leaked.
 */
export function verifyCronSecret(provided: string, configured: string | undefined): boolean {
  if (!configured || !provided) return false;
  const expectedHash = crypto.createHash('sha256').update(configured, 'utf8').digest();
  const providedHash = crypto.createHash('sha256').update(provided, 'utf8').digest();
  return crypto.timingSafeEqual(expectedHash, providedHash);
}

export function isDemoEnabled(): boolean {
  return process.env.DEMO_ENABLED === 'true';
}

export function getDemoTokenSecret(): string | null {
  const raw = process.env.DEMO_TOKEN_SECRET;
  if (!raw || typeof raw !== 'string') return null;
  if (Buffer.byteLength(raw, 'utf8') < DEMO_MIN_SECRET_BYTES) return null;
  return raw;
}

export function isDemoTokenString(token: string): boolean {
  return token.startsWith(DEMO_TOKEN_PREFIX);
}

function signDemoPayload(payloadB64: string, secret: string): Buffer {
  return crypto
    .createHmac('sha256', secret)
    .update(`${DEMO_TOKEN_PREFIX}${payloadB64}`, 'utf8')
    .digest();
}

/**
 * Mints a short-lived HMAC-SHA256 demo token containing ONLY sub, iat, exp, and scope.
 * Fixed algorithm — no alg header, no negotiation path.
 */
export function signDemoToken(
  tenantId: string,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): { token: string; payload: DemoTokenPayload } {
  if (!UUID_REGEX.test(tenantId)) {
    throw new Error('Demo tenant id must be a valid UUID.');
  }
  if (Buffer.byteLength(secret, 'utf8') < DEMO_MIN_SECRET_BYTES) {
    throw new Error('Demo token signing secret is too short.');
  }

  const payload: DemoTokenPayload = {
    sub: tenantId,
    iat: nowSec,
    exp: nowSec + DEMO_TOKEN_TTL_SECONDS,
    scope: DEMO_TOKEN_SCOPE,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = signDemoPayload(payloadB64, secret).toString('base64url');

  return {
    token: `${DEMO_TOKEN_PREFIX}${payloadB64}.${sigB64}`,
    payload,
  };
}

/**
 * Strictly verifies an `rnt_demo.*` HMAC-SHA256 token using constant-time signature
 * comparison, strict payload shape checks, and expiry validation.
 */
export function verifyDemoToken(
  token: string,
  secret: string,
  nowSec: number = Math.floor(Date.now() / 1000),
): DemoTokenVerifyResult {
  if (!secret || Buffer.byteLength(secret, 'utf8') < DEMO_MIN_SECRET_BYTES) {
    return { valid: false, reason: 'invalid_secret' };
  }
  if (!token || !token.startsWith(DEMO_TOKEN_PREFIX)) {
    return { valid: false, reason: 'missing_prefix' };
  }

  const rest = token.slice(DEMO_TOKEN_PREFIX.length);
  const parts = rest.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'malformed_parts' };
  }

  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64 || !BASE64URL_REGEX.test(payloadB64) || !BASE64URL_REGEX.test(sigB64)) {
    return { valid: false, reason: 'malformed_encoding' };
  }

  const expectedSig = signDemoPayload(payloadB64, secret);
  let providedSig: Buffer;
  try {
    providedSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return { valid: false, reason: 'bad_sig_encoding' };
  }

  if (providedSig.length !== expectedSig.length) {
    return { valid: false, reason: 'sig_length_mismatch' };
  }
  if (providedSig.toString('base64url') !== sigB64) {
    return { valid: false, reason: 'non_canonical_sig_encoding' };
  }
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) {
    return { valid: false, reason: 'bad_signature' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'invalid_json' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, reason: 'invalid_payload' };
  }

  const record = parsed as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 4) {
    return { valid: false, reason: 'unexpected_claims' };
  }

  const { sub, iat, exp, scope } = record;
  if (typeof sub !== 'string' || !UUID_REGEX.test(sub)) {
    return { valid: false, reason: 'invalid_sub' };
  }
  if (scope !== DEMO_TOKEN_SCOPE) {
    return { valid: false, reason: 'invalid_scope' };
  }
  if (typeof iat !== 'number' || typeof exp !== 'number' || !Number.isInteger(iat) || !Number.isInteger(exp)) {
    return { valid: false, reason: 'invalid_timestamps' };
  }
  if (exp <= iat || exp - iat > DEMO_TOKEN_TTL_SECONDS) {
    return { valid: false, reason: 'invalid_ttl' };
  }
  if (iat > nowSec + CLOCK_SKEW_SECONDS) {
    return { valid: false, reason: 'issued_in_future' };
  }
  if (exp <= nowSec) {
    return { valid: false, reason: 'expired' };
  }

  return {
    valid: true,
    payload: { sub, iat, exp, scope },
  };
}

export function isDemoResetStale(
  lastResetAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!lastResetAt) return true;
  const parsed = Date.parse(lastResetAt);
  if (!Number.isFinite(parsed)) return true;
  return nowMs - parsed > DEMO_RESET_INTERVAL_MS;
}

/**
 * Sanitizes profile response for demo requests so no email or credential-adjacent
 * fields are ever returned.
 */
export function sanitizeDemoProfileResponse(
  profile: Database['public']['Tables']['profiles']['Row'] | null,
) {
  if (!profile) return null;
  return {
    id: profile.id,
    full_name: profile.full_name,
    business_name: profile.business_name,
    industry: profile.industry,
    currency: profile.currency,
    timezone: profile.timezone,
    phone: profile.phone,
    avatar_url: profile.avatar_url,
    onboarding_completed: true,
    preferences: profile.preferences,
    tax_enabled: profile.tax_enabled,
    tax_name: profile.tax_name,
    tax_rate: profile.tax_rate,
    tax_id: profile.tax_id,
    business_address: profile.business_address,
    business_state: profile.business_state,
    business_email: profile.business_email,
    sac_code: null,
    invoice_prefix: profile.invoice_prefix,
    invoice_terms: profile.invoice_terms,
    logo_url: profile.logo_url,
    default_delivery_fee: profile.default_delivery_fee,
    default_security_deposit: profile.default_security_deposit,
    insurance_basic_rate: profile.insurance_basic_rate,
    insurance_premium_rate: profile.insurance_premium_rate,
    is_demo: true,
  };
}

function addDaysToDateKey(dateKey: string, dayOffset: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + dayOffset));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
}

function demoShopDateTime(base: Date, dayOffset: number, hour: number, minute: number): string {
  const baseKey = getShopDateKey(base, DEMO_TIMEZONE);
  const targetKey = addDaysToDateKey(baseKey, dayOffset);
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return parseShopLocalToUtcIso(targetKey, `${hh}:${mm}`, DEMO_TIMEZONE);
}

function demoShopDateOnly(base: Date, dayOffset: number): string {
  const baseKey = getShopDateKey(base, DEMO_TIMEZONE);
  return addDaysToDateKey(baseKey, dayOffset);
}

export interface DemoSeedPlan {
  profile: Database['public']['Tables']['profiles']['Update'] & { id: string; business_name: string };
  subscription: Database['public']['Tables']['subscriptions']['Insert'];
  categories: Array<{ key: string; name: string }>;
  assets: Array<{
    key: string;
    categoryKey: string;
    name: string;
    sku: string;
    daily_rate: number;
    replacement_value: number;
    health_score: number;
    status: 'Available' | 'Rented' | 'Maintenance';
    image_url: string;
  }>;
  customers: Array<{
    key: string;
    name: string;
    email: string;
    phone: string;
    tier: 'Standard' | 'Premium' | 'VIP Gold';
    kyc_status: 'Verified' | 'Pending';
    address: string;
  }>;
  liveBooking: {
    customerKey: string;
    assetKeys: string[];
    start_date: string;
    end_date: string;
    pickup_at: string;
    return_at: string;
    booking_timezone: string;
    pricing_days_snapshot: number;
    actual_handover_at: string;
    status: 'Active';
    delivery_type: 'Pickup';
    insurance_type: 'Basic';
    place_of_supply: string;
    subtotal: number;
    discount: number;
    discount_type: null;
    discount_value: null;
    tax_rate: number;
    tax_name: string;
    tax_amount: number;
    total_amount: number;
    advance_paid: number;
    security_deposit: number;
    payment_method: 'UPI';
    notes: string;
    ledger: Array<{ amount: number; kind: string; method: string; paid_at: string; note: string }>;
  };
  settledBooking: {
    customerKey: string;
    assetKeys: string[];
    start_date: string;
    end_date: string;
    pickup_at: string;
    return_at: string;
    booking_timezone: string;
    pricing_days_snapshot: number;
    actual_handover_at: string;
    actual_return_at: string;
    status: 'Completed';
    delivery_type: 'Delivery';
    insurance_type: 'None';
    place_of_supply: string;
    subtotal: number;
    discount: number;
    discount_type: 'Rupees';
    discount_value: number;
    tax_rate: number;
    tax_name: string;
    tax_amount: number;
    total_amount: number;
    advance_paid: number;
    security_deposit: number;
    payment_method: 'UPI';
    notes: string;
    ledger: Array<{ amount: number; kind: string; method: string; paid_at: string; note: string }>;
  };
  maintenanceLog: {
    assetKey: string;
    description: string;
    technician: string;
    cost: number;
    date: string;
    status: 'Pending';
  };
  notifications: Array<{
    title: string;
    message: string;
    type: 'info';
    link: string;
    is_read: boolean;
  }>;
}

/**
 * Pure builder for the canonical ShutterCraft Rentals (Demo) seed dataset.
 * Dates are computed relative to `now` so the dashboard always looks live.
 * SAC is intentionally left blank until confirmed with a CA.
 */
export function buildDemoSeedPlan(tenantId: string, now: Date = new Date()): DemoSeedPlan {
  const nowIso = now.toISOString();
  const nextYearIso = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();

  // Live booking math (exact match to calculateAuthoritativeBookingTotals):
  // (3500 + 1200) * 3 = 14100; Basic insurance 150 * 3 * 2 = 900; pre-tax = 15000
  // GST 18% = 2700 (CGST 9% 1350 + SGST 9% 1350); total = 17700
  // Advance 7000 => Due 10700; Deposit held 10000
  // Duration: Day -1 10:00 AM IST -> Day +1 6:00 PM IST (56h -> billed as 3 days)
  const liveStart = demoShopDateTime(now, -1, 10, 0);
  const liveEnd = demoShopDateTime(now, 1, 18, 0);
  const liveHandover = demoShopDateTime(now, -1, 10, 15);

  // Settled booking math (exact match to calculateAuthoritativeBookingTotals):
  // (2000 + 900) * 3 = 8700; Delivery = 200; Discount = 400; pre-tax = 8500
  // GST 18% = 1530 (CGST 9% 765 + SGST 9% 765); total = 10030
  // Advance 4000 + Balance 6030 = 10030 => Due 0; Deposit 5000 held - 5000 refunded = 0
  // Duration: Day -5 10:30 AM IST -> Day -3 6:00 PM IST (55.5h -> billed as 3 days)
  const settledStart = demoShopDateTime(now, -5, 10, 30);
  const settledEnd = demoShopDateTime(now, -3, 18, 0);
  const settledHandover = demoShopDateTime(now, -5, 10, 35);
  const settledReturn = demoShopDateTime(now, -3, 17, 45);

  return {
    profile: {
      id: tenantId,
      business_name: DEMO_BUSINESS_NAME,
      full_name: 'Aarav Nair (Demo)',
      industry: 'Audio & Visual',
      currency: 'INR',
      timezone: DEMO_TIMEZONE,
      phone: '+91 90000 00000',
      avatar_url: null,
      onboarding_completed: true,
      is_demo: true,
      demo_last_reset_at: nowIso,
      tax_enabled: true,
      tax_name: 'GST',
      tax_rate: 18,
      tax_id: DEMO_SAMPLE_GSTIN,
      business_state: DEMO_BUSINESS_STATE,
      business_address: '14 MG Road, Kochi, Kerala 682016',
      business_email: 'demo@shuttercraft.example',
      sac_code: null,
      invoice_prefix: 'DEMO',
      invoice_terms:
        'Sample invoice from ShutterCraft Rentals (Demo). Valid ID required at pickup. Late returns billed hourly after 60-min grace period.',
      logo_url: null,
      default_delivery_fee: 200,
      default_security_deposit: 5000,
      insurance_basic_rate: 150,
      insurance_premium_rate: 350,
      preferences: {
        smsAlerts: false,
        emailAlerts: false,
        lowInventory: true,
        weeklyReports: false,
      },
      updated_at: nowIso,
    },
    subscription: {
      tenant_id: tenantId,
      plan_id: 'growth',
      billing_cycle: 'annual',
      status: 'active',
      trial_ends_at: null,
      current_period_end: nextYearIso,
      updated_at: nowIso,
    },
    categories: [
      { key: 'cameras', name: 'Cinema & Mirrorless Cameras' },
      { key: 'lenses', name: 'Lenses' },
      { key: 'gimbals', name: 'Stabilizers & Gimbals' },
      { key: 'lighting', name: 'Lighting & Audio' },
    ],
    assets: [
      {
        key: 'fx3',
        categoryKey: 'cameras',
        name: 'Sony FX3 Cinema Body',
        sku: 'SCR-CAM-001',
        daily_rate: 3500,
        replacement_value: 320000,
        health_score: 96,
        status: 'Rented',
        image_url: '/default-asset.svg',
      },
      {
        key: 'a7iv',
        categoryKey: 'cameras',
        name: 'Sony A7 IV Mirrorless',
        sku: 'SCR-CAM-002',
        daily_rate: 2000,
        replacement_value: 210000,
        health_score: 98,
        status: 'Available',
        image_url: '/default-asset.svg',
      },
      {
        key: 'gm2470',
        categoryKey: 'lenses',
        name: 'Sony FE 24-70mm f/2.8 GM II',
        sku: 'SCR-LEN-001',
        daily_rate: 1200,
        replacement_value: 185000,
        health_score: 95,
        status: 'Rented',
        image_url: '/default-asset.svg',
      },
      {
        key: 'gm70200',
        categoryKey: 'lenses',
        name: 'Sony FE 70-200mm f/2.8 GM II',
        sku: 'SCR-LEN-002',
        daily_rate: 1400,
        replacement_value: 220000,
        health_score: 99,
        status: 'Available',
        image_url: '/default-asset.svg',
      },
      {
        key: 'rs4',
        categoryKey: 'gimbals',
        name: 'DJI Ronin RS4 Pro Gimbal',
        sku: 'SCR-GMB-001',
        daily_rate: 900,
        replacement_value: 75000,
        health_score: 92,
        status: 'Available',
        image_url: '/default-asset.svg',
      },
      {
        key: 'aputure300d',
        categoryKey: 'lighting',
        name: 'Aputure 300d II LED Kit',
        sku: 'SCR-LGT-001',
        daily_rate: 1000,
        replacement_value: 95000,
        health_score: 88,
        status: 'Available',
        image_url: '/default-asset.svg',
      },
      {
        key: 'mkh416',
        categoryKey: 'lighting',
        name: 'Sennheiser MKH 416 Boom Mic',
        sku: 'SCR-AUD-001',
        daily_rate: 700,
        replacement_value: 85000,
        health_score: 90,
        status: 'Maintenance',
        image_url: '/default-asset.svg',
      },
    ],
    customers: [
      {
        key: 'vikram',
        name: 'Vikram Menon',
        email: 'vikram.menon@demo.example',
        phone: '+91 90000 00001',
        tier: 'VIP Gold',
        kyc_status: 'Verified',
        address: 'Panampilly Nagar, Kochi, Kerala',
      },
      {
        key: 'meera',
        name: 'Meera Krishnan',
        email: 'meera.krishnan@demo.example',
        phone: '+91 90000 00002',
        tier: 'Premium',
        kyc_status: 'Verified',
        address: 'Edappally, Kochi, Kerala',
      },
      {
        key: 'rohan',
        name: 'Rohan Thomas',
        email: 'rohan.thomas@demo.example',
        phone: '+91 90000 00003',
        tier: 'Standard',
        kyc_status: 'Pending',
        address: 'Kakkanad, Kochi, Kerala',
      },
    ],
    liveBooking: {
      customerKey: 'vikram',
      assetKeys: ['fx3', 'gm2470'],
      start_date: liveStart,
      end_date: liveEnd,
      pickup_at: liveStart,
      return_at: liveEnd,
      booking_timezone: DEMO_TIMEZONE,
      pricing_days_snapshot: 3,
      actual_handover_at: liveHandover,
      status: 'Active',
      delivery_type: 'Pickup',
      insurance_type: 'Basic',
      place_of_supply: DEMO_BUSINESS_STATE,
      subtotal: 14100,
      discount: 0,
      discount_type: null,
      discount_value: null,
      tax_rate: 18,
      tax_name: 'GST',
      tax_amount: 2700,
      total_amount: 17700,
      advance_paid: 7000,
      security_deposit: 10000,
      payment_method: 'UPI',
      notes: 'Demo live booking — Sony FX3 commercial shoot kit (sample data).',
      ledger: [
        {
          amount: 17700,
          kind: 'rent_charge',
          method: 'System',
          paid_at: liveStart,
          note: 'Rental charge (3 days incl. Basic protection & 18% GST)',
        },
        {
          amount: 7000,
          kind: 'advance',
          method: 'UPI',
          paid_at: liveHandover,
          note: 'Advance received at pickup',
        },
        {
          amount: 10000,
          kind: 'deposit_hold',
          method: 'UPI',
          paid_at: liveHandover,
          note: 'Refundable security deposit held',
        },
      ],
    },
    settledBooking: {
      customerKey: 'meera',
      assetKeys: ['a7iv', 'rs4'],
      start_date: settledStart,
      end_date: settledEnd,
      pickup_at: settledStart,
      return_at: settledEnd,
      booking_timezone: DEMO_TIMEZONE,
      pricing_days_snapshot: 3,
      actual_handover_at: settledHandover,
      actual_return_at: settledReturn,
      status: 'Completed',
      delivery_type: 'Delivery',
      insurance_type: 'None',
      place_of_supply: DEMO_BUSINESS_STATE,
      subtotal: 8700,
      discount: 400,
      discount_type: 'Rupees',
      discount_value: 400,
      tax_rate: 18,
      tax_name: 'GST',
      tax_amount: 1530,
      total_amount: 10030,
      advance_paid: 4000,
      security_deposit: 5000,
      payment_method: 'UPI',
      notes: 'Demo settled booking — pre-wedding film kit (sample invoice).',
      ledger: [
        {
          amount: 10030,
          kind: 'rent_charge',
          method: 'System',
          paid_at: settledStart,
          note: 'Rental charge (3 days incl. delivery, ₹400 discount & 18% GST)',
        },
        {
          amount: 4000,
          kind: 'advance',
          method: 'UPI',
          paid_at: settledHandover,
          note: 'Advance received on dispatch',
        },
        {
          amount: 6030,
          kind: 'balance',
          method: 'Card',
          paid_at: settledReturn,
          note: 'Final balance settled on return',
        },
        {
          amount: 5000,
          kind: 'deposit_hold',
          method: 'UPI',
          paid_at: settledHandover,
          note: 'Refundable security deposit held',
        },
        {
          amount: 5000,
          kind: 'deposit_refund',
          method: 'UPI',
          paid_at: settledReturn,
          note: 'Full security deposit refunded after inspection',
        },
      ],
    },
    maintenanceLog: {
      assetKey: 'mkh416',
      description: 'XLR connector inspection & windshield replacement',
      technician: 'Kochi Audio Lab',
      cost: 850,
      date: demoShopDateOnly(now, 0),
      status: 'Pending',
    },
    notifications: [
      {
        title: 'Welcome to ShutterCraft Rentals (Demo)',
        message: 'Explore sample assets, a live booking, and a settled GST invoice in read-only mode.',
        type: 'info',
        link: '/bookings',
        is_read: false,
      },
      {
        title: 'Live Booking Out: Sony FX3 Cinema Kit',
        message: 'Vikram Menon picked up SCR-CAM-001 & SCR-LEN-001. Balance due ₹10,700.',
        type: 'info',
        link: '/bookings',
        is_read: true,
      },
    ],
  };
}

// In-process mutex serializing resets for a single backend instance.
// Note: If scaling to multiple backend instances, replace with a Postgres advisory lock.
let activeResetPromise: Promise<unknown> | null = null;

async function withDemoResetLock<T>(fn: () => Promise<T>): Promise<T> {
  while (activeResetPromise) {
    try {
      await activeResetPromise;
    } catch {
      // Wait for prior attempt to settle before acquiring lock
    }
  }
  const current = fn();
  activeResetPromise = current;
  try {
    return await current;
  } finally {
    if (activeResetPromise === current) {
      activeResetPromise = null;
    }
  }
}

export async function resolveDemoTenant(
  supabase: TypedSupabaseClient,
): Promise<{ id: string; demo_last_reset_at: string | null } | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, demo_last_reset_at')
    .eq('is_demo', true)
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function verifyDemoTenantActive(
  supabase: TypedSupabaseClient,
  tenantId: string,
): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, is_demo')
    .eq('id', tenantId)
    .maybeSingle();

  if (error || !data) return false;
  return data.is_demo === true;
}

async function removeFolderRecursive(
  supabase: TypedSupabaseClient,
  bucket: string,
  prefix: string,
  depth = 0,
): Promise<void> {
  if (depth > 4) return;
  const { data: entries } = await supabase.storage.from(bucket).list(prefix, { limit: 100 });
  if (!entries || entries.length === 0) return;
  const filePaths: string[] = [];
  for (const entry of entries) {
    const fullPath = `${prefix}/${entry.name}`;
    if (entry.id === null || !entry.metadata) {
      await removeFolderRecursive(supabase, bucket, fullPath, depth + 1);
    } else {
      filePaths.push(fullPath);
    }
  }
  if (filePaths.length > 0) {
    await supabase.storage.from(bucket).remove(filePaths);
  }
}

async function cleanupDemoStorage(supabase: TypedSupabaseClient, tenantId: string): Promise<void> {
  for (const bucket of STORAGE_BUCKETS) {
    try {
      await removeFolderRecursive(supabase, bucket, tenantId);
    } catch {
      // Best-effort storage cleanup; never fail demo reset on empty/unavailable bucket
    }
  }
}

/**
 * FK- and trigger-safe reset + re-seed of the isolated demo tenant.
 * Deletes bookings BEFORE assets (respecting trg_assets_prevent_delete_with_refs)
 * and deletes payment reversals BEFORE original payments (respecting reversal_of FK).
 */
export async function seedDemoWorkspaceUnlocked(
  supabase: TypedSupabaseClient,
  tenantId: string,
): Promise<DemoSeedSummary> {
  const isDemo = await verifyDemoTenantActive(supabase, tenantId);
  if (!isDemo) {
    throw new Error('Refusing to reset non-demo tenant.');
  }

  // Explicitly remove condition photo files and rows BEFORE deleting bookings/payments/assets
  // (satisfies prevent_linked_condition_photo_delete trigger cleanly)
  const { data: existingCondPhotos } = await supabase
    .from('booking_condition_photos')
    .select('storage_path')
    .eq('tenant_id', tenantId);
  const condPhotoPaths = (existingCondPhotos || [])
    .map((p) => p.storage_path)
    .filter(Boolean);
  if (condPhotoPaths.length > 0) {
    await supabase.storage.from('condition-photos').remove(condPhotoPaths).catch(() => {});
  }
  await supabase.from('condition_photo_payment_links').delete().eq('tenant_id', tenantId);
  await supabase.from('booking_condition_photos').delete().eq('tenant_id', tenantId);
  await supabase.from('booking_condition_events').delete().eq('tenant_id', tenantId);

  await cleanupDemoStorage(supabase, tenantId);

  const [{ data: existingAssets }, { data: existingBookings }] = await Promise.all([
    supabase.from('assets').select('id').eq('tenant_id', tenantId),
    supabase.from('bookings').select('id').eq('tenant_id', tenantId),
  ]);
  const assetIds = (existingAssets || []).map((a) => a.id);
  const bookingIds = (existingBookings || []).map((b) => b.id);

  await supabase.from('notifications').delete().eq('tenant_id', tenantId);
  if (assetIds.length > 0) {
    await supabase.from('maintenance_logs').delete().in('asset_id', assetIds);
  }
  await supabase.from('payments').delete().eq('tenant_id', tenantId).not('reversal_of', 'is', null);
  await supabase.from('payments').delete().eq('tenant_id', tenantId);
  if (bookingIds.length > 0) {
    await supabase.from('booking_assets').delete().in('booking_id', bookingIds);
  }
  await supabase.from('bookings').delete().eq('tenant_id', tenantId);
  await supabase.from('customer_documents').delete().eq('tenant_id', tenantId);
  await supabase.from('customers').delete().eq('tenant_id', tenantId);
  await supabase.from('assets').delete().eq('tenant_id', tenantId);
  await supabase.from('categories').delete().eq('tenant_id', tenantId);

  const now = new Date();
  const plan = buildDemoSeedPlan(tenantId, now);

  const { error: profErr } = await supabase
    .from('profiles')
    .upsert(plan.profile, { onConflict: 'id' });
  if (profErr) throw profErr;

  const { error: subErr } = await supabase
    .from('subscriptions')
    .upsert(plan.subscription, { onConflict: 'tenant_id' });
  if (subErr) throw subErr;

  const { data: insertedCategories, error: catErr } = await supabase
    .from('categories')
    .insert(plan.categories.map((c) => ({ tenant_id: tenantId, name: c.name })))
    .select('id, name');
  if (catErr) throw catErr;
  const catIdByKey = new Map<string, string>();
  for (const c of plan.categories) {
    const row = (insertedCategories || []).find((r) => r.name === c.name);
    if (row) catIdByKey.set(c.key, row.id);
  }

  const { data: insertedAssets, error: assetErr } = await supabase
    .from('assets')
    .insert(
      plan.assets.map((a) => ({
        tenant_id: tenantId,
        category_id: catIdByKey.get(a.categoryKey) ?? null,
        name: a.name,
        sku: a.sku,
        daily_rate: a.daily_rate,
        replacement_value: a.replacement_value,
        health_score: a.health_score,
        status: a.status,
        image_url: a.image_url,
      })),
    )
    .select('id, sku');
  if (assetErr) throw assetErr;
  const assetIdByKey = new Map<string, string>();
  for (const a of plan.assets) {
    const row = (insertedAssets || []).find((r) => r.sku === a.sku);
    if (row) assetIdByKey.set(a.key, row.id);
  }

  const { data: insertedCustomers, error: custErr } = await supabase
    .from('customers')
    .insert(
      plan.customers.map((c) => ({
        tenant_id: tenantId,
        name: c.name,
        email: c.email,
        phone: c.phone,
        tier: c.tier,
        kyc_status: c.kyc_status,
        address: c.address,
      })),
    )
    .select('id, email');
  if (custErr) throw custErr;
  const customerIdByKey = new Map<string, string>();
  for (const c of plan.customers) {
    const row = (insertedCustomers || []).find((r) => r.email === c.email);
    if (row) customerIdByKey.set(c.key, row.id);
  }

  const liveCustomerId = customerIdByKey.get(plan.liveBooking.customerKey);
  const settledCustomerId = customerIdByKey.get(plan.settledBooking.customerKey);
  if (!liveCustomerId || !settledCustomerId) {
    throw new Error('Demo seed failed to resolve customer IDs.');
  }

  const settledShareToken = crypto.randomBytes(16).toString('hex');

  const { data: liveBookingRow, error: liveErr } = await supabase
    .from('bookings')
    .insert({
      tenant_id: tenantId,
      customer_id: liveCustomerId,
      start_date: plan.liveBooking.start_date,
      end_date: plan.liveBooking.end_date,
      pickup_at: plan.liveBooking.pickup_at,
      return_at: plan.liveBooking.return_at,
      booking_timezone: plan.liveBooking.booking_timezone,
      is_legacy_migrated: false,
      pricing_days_snapshot: plan.liveBooking.pricing_days_snapshot,
      actual_handover_at: plan.liveBooking.actual_handover_at,
      status: plan.liveBooking.status,
      delivery_type: plan.liveBooking.delivery_type,
      insurance_type: plan.liveBooking.insurance_type,
      place_of_supply: plan.liveBooking.place_of_supply,
      tax_type: 'cgst_sgst',
      shop_state: plan.liveBooking.place_of_supply,
      shop_gstin: plan.profile.tax_id,
      shop_name: plan.profile.business_name,
      shop_address: plan.profile.business_address,
      customer_state: plan.liveBooking.place_of_supply,
      tax_mode: 'exclusive',
      subtotal: plan.liveBooking.subtotal,
      discount: plan.liveBooking.discount,
      discount_type: plan.liveBooking.discount_type,
      discount_value: plan.liveBooking.discount_value,
      tax_rate: plan.liveBooking.tax_rate,
      tax_name: plan.liveBooking.tax_name,
      tax_amount: plan.liveBooking.tax_amount,
      total_amount: plan.liveBooking.total_amount,
      advance_paid: plan.liveBooking.advance_paid,
      security_deposit: plan.liveBooking.security_deposit,
      payment_method: plan.liveBooking.payment_method,
      notes: plan.liveBooking.notes,
    })
    .select('id')
    .single();
  if (liveErr) throw liveErr;

  const { data: settledBookingRow, error: settledErr } = await supabase
    .from('bookings')
    .insert({
      tenant_id: tenantId,
      customer_id: settledCustomerId,
      start_date: plan.settledBooking.start_date,
      end_date: plan.settledBooking.end_date,
      pickup_at: plan.settledBooking.pickup_at,
      return_at: plan.settledBooking.return_at,
      booking_timezone: plan.settledBooking.booking_timezone,
      is_legacy_migrated: false,
      pricing_days_snapshot: plan.settledBooking.pricing_days_snapshot,
      actual_handover_at: plan.settledBooking.actual_handover_at,
      actual_return_at: plan.settledBooking.actual_return_at,
      status: plan.settledBooking.status,
      delivery_type: plan.settledBooking.delivery_type,
      insurance_type: plan.settledBooking.insurance_type,
      place_of_supply: plan.settledBooking.place_of_supply,
      tax_type: 'cgst_sgst',
      shop_state: plan.settledBooking.place_of_supply,
      shop_gstin: plan.profile.tax_id,
      shop_name: plan.profile.business_name,
      shop_address: plan.profile.business_address,
      customer_state: plan.settledBooking.place_of_supply,
      tax_mode: 'exclusive',
      subtotal: plan.settledBooking.subtotal,
      discount: plan.settledBooking.discount,
      discount_type: plan.settledBooking.discount_type,
      discount_value: plan.settledBooking.discount_value,
      tax_rate: plan.settledBooking.tax_rate,
      tax_name: plan.settledBooking.tax_name,
      tax_amount: plan.settledBooking.tax_amount,
      total_amount: plan.settledBooking.total_amount,
      advance_paid: plan.settledBooking.advance_paid,
      security_deposit: plan.settledBooking.security_deposit,
      payment_method: plan.settledBooking.payment_method,
      share_token: settledShareToken,
      notes: plan.settledBooking.notes,
    })
    .select('id')
    .single();
  if (settledErr) throw settledErr;

  const bookingAssetRows = [
    ...plan.liveBooking.assetKeys.map((k) => ({
      booking_id: liveBookingRow.id,
      asset_id: assetIdByKey.get(k)!,
    })),
    ...plan.settledBooking.assetKeys.map((k) => ({
      booking_id: settledBookingRow.id,
      asset_id: assetIdByKey.get(k)!,
    })),
  ];
  const { error: baErr } = await supabase.from('booking_assets').insert(bookingAssetRows);
  if (baErr) throw baErr;

  const paymentRows = [
    ...plan.liveBooking.ledger.map((e) => ({
      tenant_id: tenantId,
      booking_id: liveBookingRow.id,
      amount: e.amount,
      kind: e.kind,
      direction: 1,
      method: e.method,
      paid_at: e.paid_at,
      note: e.note,
    })),
    ...plan.settledBooking.ledger.map((e) => ({
      tenant_id: tenantId,
      booking_id: settledBookingRow.id,
      amount: e.amount,
      kind: e.kind,
      direction: 1,
      method: e.method,
      paid_at: e.paid_at,
      note: e.note,
    })),
  ];
  const { error: payErr } = await supabase.from('payments').insert(paymentRows);
  if (payErr) throw payErr;

  const maintAssetId = assetIdByKey.get(plan.maintenanceLog.assetKey);
  if (!maintAssetId) throw new Error('Demo seed failed to resolve maintenance asset ID.');
  const { error: maintErr } = await supabase.from('maintenance_logs').insert({
    asset_id: maintAssetId,
    description: plan.maintenanceLog.description,
    technician: plan.maintenanceLog.technician,
    cost: plan.maintenanceLog.cost,
    date: plan.maintenanceLog.date,
    status: plan.maintenanceLog.status,
  });
  if (maintErr) throw maintErr;

  const { error: notifErr } = await supabase
    .from('notifications')
    .insert(plan.notifications.map((n) => ({ ...n, tenant_id: tenantId })));
  if (notifErr) throw notifErr;

  // Best-effort sample condition event + tiny real WebP placeholder photo for the settled booking
  let seededConditionEvents = 0;
  let seededConditionPhotos = 0;
  const settledAssetKey = plan.settledBooking.assetKeys[0];
  const settledAssetId = settledAssetKey ? assetIdByKey.get(settledAssetKey) : undefined;
  if (settledAssetId) {
    try {
      const handoverIso = plan.settledBooking.actual_handover_at || plan.settledBooking.pickup_at;
      const returnIso = plan.settledBooking.actual_return_at || plan.settledBooking.return_at;

      const { data: handoverEvent } = await supabase
        .from('booking_condition_events')
        .insert({
          tenant_id: tenantId,
          booking_id: settledBookingRow.id,
          asset_id: settledAssetId,
          event_type: 'handover',
          recorded_at: handoverIso,
          recorded_by: tenantId,
          notes: 'All kit components inspected cleanly at counter.',
          has_damage: false,
          has_missing: false,
          locked_at: returnIso,
          checklist_snapshot: [
            { id: 'body', label: 'Camera body', status: 'ok' },
            { id: 'lens', label: 'Lens & mount', status: 'ok' },
            { id: 'battery', label: 'Battery', status: 'ok' },
            { id: 'charger', label: 'Charger & cable', status: 'ok' },
            { id: 'card', label: 'Memory card', status: 'ok' },
            { id: 'bag', label: 'Carry bag / case', status: 'ok' },
          ],
        })
        .select('id')
        .single();

      const { data: returnEvent } = await supabase
        .from('booking_condition_events')
        .insert({
          tenant_id: tenantId,
          booking_id: settledBookingRow.id,
          asset_id: settledAssetId,
          event_type: 'return',
          recorded_at: returnIso,
          recorded_by: tenantId,
          notes: 'Returned clean with minor smudge wiped off.',
          has_damage: false,
          has_missing: false,
          locked_at: returnIso,
          checklist_snapshot: [
            { id: 'body', label: 'Camera body', status: 'ok' },
            { id: 'lens', label: 'Lens & mount', status: 'ok' },
            { id: 'battery', label: 'Battery', status: 'ok' },
            { id: 'charger', label: 'Charger & cable', status: 'ok' },
            { id: 'card', label: 'Memory card', status: 'ok' },
            { id: 'bag', label: 'Carry bag / case', status: 'ok' },
          ],
        })
        .select('id')
        .single();

      seededConditionEvents = (handoverEvent ? 1 : 0) + (returnEvent ? 1 : 0);

      for (const [eventType, ev] of [
        ['handover', handoverEvent],
        ['return', returnEvent],
      ] as const) {
        if (!ev) continue;
        const photoId = crypto.randomUUID();
        const storagePath = `${tenantId}/${settledBookingRow.id}/${eventType}/${photoId}.webp`;
        const { error: uploadErr } = await supabase.storage
          .from('condition-photos')
          .upload(storagePath, DEMO_PLACEHOLDER_WEBP_BUFFER, {
            contentType: 'image/webp',
            upsert: true,
          });
        if (!uploadErr) {
          const { error: photoErr } = await supabase.from('booking_condition_photos').insert({
            id: photoId,
            tenant_id: tenantId,
            booking_id: settledBookingRow.id,
            asset_id: settledAssetId,
            condition_event_id: ev.id,
            event_type: eventType,
            storage_path: storagePath,
            mime_type: 'image/webp',
            file_size_bytes: DEMO_PLACEHOLDER_WEBP_BUFFER.byteLength,
            status: 'ready',
            caption: `Sample ${eventType} condition photo`,
            uploaded_by: tenantId,
            uploaded_at: eventType === 'handover' ? handoverIso : returnIso,
          });
          if (!photoErr) seededConditionPhotos += 1;
        }
      }
    } catch {
      // Best-effort sample condition seed; never break demo reset if migration not yet applied
    }
  }

  return {
    categories: plan.categories.length,
    assets: plan.assets.length,
    customers: plan.customers.length,
    bookings: 2,
    payments: paymentRows.length,
    maintenanceLogs: 1,
    notifications: plan.notifications.length,
    conditionEvents: seededConditionEvents,
    conditionPhotos: seededConditionPhotos,
    resetAt: plan.profile.demo_last_reset_at || now.toISOString(),
    settledShareToken,
  };
}

export async function resetDemoWorkspace(): Promise<DemoSeedSummary> {
  const supabase = getAdminClient();
  return withDemoResetLock(async () => {
    const demoTenant = await resolveDemoTenant(supabase);
    if (!demoTenant) {
      throw new HttpError(404, 'Demo workspace is not initialized.');
    }
    return seedDemoWorkspaceUnlocked(supabase, demoTenant.id);
  });
}

/**
 * Mints a short-lived read-only demo session token. Runs lazy reset inside the mutex
 * if last reset is older than 6 hours (or never reset). Fails closed on any misconfig or error.
 */
export async function mintDemoSession(): Promise<DemoSessionResponse> {
  if (!isDemoEnabled()) {
    throw new HttpError(503, DEMO_UNAVAILABLE_MESSAGE);
  }

  const secret = getDemoTokenSecret();
  if (!secret) {
    process.stderr.write('[Demo] Session requested, but signing secret is missing or too short.\n');
    throw new HttpError(503, DEMO_UNAVAILABLE_MESSAGE);
  }

  const supabase = getAdminClient();
  const demoTenant = await resolveDemoTenant(supabase);
  if (!demoTenant) {
    process.stderr.write('[Demo] Session requested, but no demo profile exists.\n');
    throw new HttpError(503, DEMO_UNAVAILABLE_MESSAGE);
  }

  if (isDemoResetStale(demoTenant.demo_last_reset_at)) {
    try {
      await withDemoResetLock(async () => {
        const refreshed = await resolveDemoTenant(supabase);
        if (!refreshed) {
          throw new Error('Demo profile disappeared during reset.');
        }
        if (isDemoResetStale(refreshed.demo_last_reset_at)) {
          await seedDemoWorkspaceUnlocked(supabase, refreshed.id);
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      process.stderr.write(`[Demo] Lazy reset failed during session mint: ${msg}\n`);
      throw new HttpError(503, DEMO_UNAVAILABLE_MESSAGE);
    }
  }

  const { token, payload } = signDemoToken(demoTenant.id, secret);
  return {
    token,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
    expiresIn: DEMO_TOKEN_TTL_SECONDS,
    isDemo: true,
    readOnly: true,
  };
}
