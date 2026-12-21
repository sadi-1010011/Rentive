/**
 * Pure helpers for parsing Supabase email verification / OAuth / recovery callbacks
 * and managing resend cooldown & link-expiry timers.
 */

export type AuthCallbackType = 'signup' | 'recovery' | 'invite' | 'email_change' | 'magiclink' | null;

export interface ParsedAuthCallback {
  code: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  type: AuthCallbackType;
  next: string | null;
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

const KNOWN_TYPES = new Set(['signup', 'recovery', 'invite', 'email_change', 'magiclink']);

function parseType(raw: string | null): AuthCallbackType {
  if (!raw) return null;
  const normalized = raw.toLowerCase();
  return KNOWN_TYPES.has(normalized) ? (normalized as AuthCallbackType) : null;
}

export function parseAuthCallbackParams(search: string, hash: string): ParsedAuthCallback {
  const queryParams = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const hashClean = hash.startsWith('#') ? hash.slice(1) : hash;
  const hashParams = new URLSearchParams(hashClean);

  return {
    code: queryParams.get('code') || hashParams.get('code'),
    accessToken: hashParams.get('access_token'),
    refreshToken: hashParams.get('refresh_token'),
    type: parseType(hashParams.get('type') || queryParams.get('type')),
    next: queryParams.get('next'),
    error: hashParams.get('error') || queryParams.get('error'),
    errorCode: hashParams.get('error_code') || queryParams.get('error_code'),
    errorDescription:
      hashParams.get('error_description') || queryParams.get('error_description'),
  };
}

/**
 * Detects whether the current URL contains Supabase auth callback params/tokens
 * (e.g. when a confirmation or recovery email lands on `/`).
 */
export function hasAuthCallbackParams(search: string, hash: string): boolean {
  const parsed = parseAuthCallbackParams(search, hash);
  return Boolean(
    parsed.code ||
      parsed.accessToken ||
      parsed.type ||
      parsed.errorCode ||
      (parsed.error && parsed.errorDescription),
  );
}

/**
 * Converts Supabase auth callback error codes into clear, actionable user copy.
 */
export function getAuthCallbackErrorMessage(parsed: ParsedAuthCallback): string {
  const code = parsed.errorCode?.toLowerCase();
  if (code === 'otp_expired') {
    return 'This link has expired. Please request a fresh verification or reset email below.';
  }
  if (code === 'access_denied' || code === 'invalid_grant') {
    return 'This link is invalid or has already been used. Request a new link or sign in directly.';
  }
  if (parsed.errorDescription) {
    return parsed.errorDescription.replace(/\+/g, ' ');
  }
  return 'We could not verify this link. It may have expired or already been used.';
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function sanitizeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//')) return null;
  return next;
}

const VERIFY_STATE_KEY = 'rentive_pending_verification';

export interface PendingVerificationState {
  email: string;
  sentAt: number;
  lastResentAt: number;
}

export function savePendingVerification(state: PendingVerificationState): void {
  try {
    sessionStorage.setItem(VERIFY_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage restrictions
  }
}

export function readPendingVerification(): PendingVerificationState | null {
  try {
    const raw = sessionStorage.getItem(VERIFY_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingVerificationState>;
    if (!parsed.email || typeof parsed.sentAt !== 'number') return null;
    return {
      email: parsed.email,
      sentAt: parsed.sentAt,
      lastResentAt: typeof parsed.lastResentAt === 'number' ? parsed.lastResentAt : parsed.sentAt,
    };
  } catch {
    return null;
  }
}

export function clearPendingVerification(): void {
  try {
    sessionStorage.removeItem(VERIFY_STATE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
