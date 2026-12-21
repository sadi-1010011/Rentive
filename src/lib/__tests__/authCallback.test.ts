import { describe, it, expect } from 'vitest';
import {
  formatCountdown,
  getAuthCallbackErrorMessage,
  hasAuthCallbackParams,
  parseAuthCallbackParams,
  sanitizeNextPath,
} from '@/lib/authCallback';

describe('authCallback helpers', () => {
  it('ignores normal marketing query strings on landing page', () => {
    expect(hasAuthCallbackParams('?utm_source=twitter&ref=abc', '')).toBe(false);
    expect(hasAuthCallbackParams('', '#features')).toBe(false);
  });

  it('detects PKCE code and implicit signup hash tokens', () => {
    expect(hasAuthCallbackParams('?code=pkce-123', '')).toBe(true);
    expect(hasAuthCallbackParams('', '#access_token=tok&refresh_token=ref&type=signup')).toBe(true);
    const parsed = parseAuthCallbackParams(
      '?next=/reset-password',
      '#access_token=abc&refresh_token=def&type=recovery',
    );
    expect(parsed.type).toBe('recovery');
    expect(parsed.accessToken).toBe('abc');
    expect(parsed.refreshToken).toBe('def');
    expect(parsed.next).toBe('/reset-password');
  });

  it('maps expired OTP errors to friendly actionable messages', () => {
    const parsed = parseAuthCallbackParams(
      '',
      '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
    );
    expect(hasAuthCallbackParams('', '#error=access_denied&error_code=otp_expired')).toBe(true);
    expect(getAuthCallbackErrorMessage(parsed)).toMatch(/expired/i);
  });

  it('formats countdown timers cleanly', () => {
    expect(formatCountdown(3600)).toBe('1:00:00');
    expect(formatCountdown(59 * 60 + 5)).toBe('59:05');
    expect(formatCountdown(45)).toBe('00:45');
    expect(formatCountdown(-10)).toBe('00:00');
  });

  it('prevents open redirects in sanitizeNextPath', () => {
    expect(sanitizeNextPath('/reset-password')).toBe('/reset-password');
    expect(sanitizeNextPath('//evil.com')).toBeNull();
    expect(sanitizeNextPath('https://evil.com')).toBeNull();
  });
});
