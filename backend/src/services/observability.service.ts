import crypto from 'node:crypto';
import { escapeEmailHtml, getAdminAlertEmail, isResendConfigured, sendEmail } from './email.service';

export type LogLevel = 'info' | 'warn' | 'error';

const REDACT_KEY_REGEX = /(secret|password|token|authorization|cookie|key|signature|dsn)/i;
const REDACT_VALUE_REGEX = /(rzp_(?:live|test)_[A-Za-z0-9]+|re_[A-Za-z0-9_]{16,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/g;

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[Truncated]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(REDACT_VALUE_REGEX, '[REDACTED]').slice(0, 500);
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message.replace(REDACT_VALUE_REGEX, '[REDACTED]').slice(0, 500),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACT_KEY_REGEX.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(value).slice(0, 200);
}

/**
 * Emits single-line structured JSON logs with automatic secret/token redaction.
 */
export function logEvent(
  level: LogLevel,
  event: string,
  context: Record<string, unknown> = {},
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...((sanitizeValue(context) as Record<string, unknown>) || {}),
  };
  const line = `${JSON.stringify(entry)}\n`;
  if (level === 'error' || level === 'warn') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

export interface ParsedSentryDsn {
  publicKey: string;
  projectId: string;
  envelopeUrl: string;
}

/**
 * Parses a standard Sentry DSN without exposing it in logs or errors.
 * Returns null if unset or invalid (app runs cleanly without Sentry).
 */
export function parseSentryDsn(rawDsn = process.env.SENTRY_DSN): ParsedSentryDsn | null {
  const dsn = (rawDsn || '').trim();
  if (!dsn || dsn.includes('placeholder')) return null;

  try {
    const parsed = new URL(dsn);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const publicKey = parsed.username;
    const projectId = parsed.pathname.replace(/^\/+|\/+$/g, '');
    if (!publicKey || !projectId || !parsed.host) return null;
    return {
      publicKey,
      projectId,
      envelopeUrl: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
    };
  } catch {
    return null;
  }
}

export function isSentryConfigured(rawDsn = process.env.SENTRY_DSN): boolean {
  return parseSentryDsn(rawDsn) !== null;
}

/**
 * Zero-dependency optional Sentry error reporter using the official Sentry Envelope API.
 * Strictly no-op when SENTRY_DSN is unset/invalid. Never throws.
 */
export async function captureException(
  err: unknown,
  context: Record<string, unknown> = {},
  options: { dsn?: string; fetchImpl?: typeof fetch } = {},
): Promise<{ sent: boolean; configured: boolean }> {
  const parsed = parseSentryDsn(options.dsn);
  if (!parsed) {
    return { sent: false, configured: false };
  }

  const doFetch = options.fetchImpl ?? fetch;
  const errorObj = err instanceof Error ? err : new Error(String(err));
  const eventId = crypto.randomUUID().replace(/-/g, '');
  const nowSec = Math.floor(Date.now() / 1000);

  const envelopeHeader = JSON.stringify({
    event_id: eventId,
    sent_at: new Date().toISOString(),
    dsn: options.dsn ?? process.env.SENTRY_DSN,
  });
  const itemHeader = JSON.stringify({ type: 'event' });
  const eventPayload = JSON.stringify({
    event_id: eventId,
    timestamp: nowSec,
    level: 'error',
    platform: 'node',
    environment: process.env.NODE_ENV || 'development',
    exception: {
      values: [
        {
          type: errorObj.name || 'Error',
          value: errorObj.message.replace(REDACT_VALUE_REGEX, '[REDACTED]').slice(0, 500),
        },
      ],
    },
    extra: sanitizeValue(context),
  });

  try {
    const res = await doFetch(parsed.envelopeUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-sentry-envelope',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=rentive-node/1.0`,
      },
      body: `${envelopeHeader}\n${itemHeader}\n${eventPayload}\n`,
      signal: AbortSignal.timeout(5_000),
    });
    return { sent: res.ok, configured: true };
  } catch {
    return { sent: false, configured: true };
  }
}

export interface FailedWebhookAlertInput {
  eventKey: string;
  eventType: string;
  reason: string;
  tenantId?: string | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
}

/**
 * Structured alert helper for failed/rejected billing webhooks.
 * Best-effort: logs JSON, forwards to Sentry if configured, POSTs to WEBHOOK_ALERT_URL
 * if configured, and sends admin email via Resend if configured. Never throws.
 */
export async function alertFailedWebhook(
  input: FailedWebhookAlertInput,
  options: {
    fetchImpl?: typeof fetch;
    alertUrl?: string;
    sentryDsn?: string;
  } = {},
): Promise<{ alerted: boolean; channels: string[] }> {
  const channels: string[] = ['structured_log'];
  const safeReason = input.reason.replace(REDACT_VALUE_REGEX, '[REDACTED]').slice(0, 240);

  logEvent('error', 'billing.webhook.failed', {
    eventKey: input.eventKey,
    eventType: input.eventType,
    reason: safeReason,
    tenantId: input.tenantId ?? null,
    razorpayOrderId: input.razorpayOrderId ?? null,
    razorpayPaymentId: input.razorpayPaymentId ?? null,
  });

  const sentryRes = await captureException(
    new Error(`Billing webhook failed: ${input.eventType} (${safeReason})`),
    {
      eventKey: input.eventKey,
      eventType: input.eventType,
      tenantId: input.tenantId ?? null,
      razorpayOrderId: input.razorpayOrderId ?? null,
      razorpayPaymentId: input.razorpayPaymentId ?? null,
    },
    { dsn: options.sentryDsn, fetchImpl: options.fetchImpl },
  );
  if (sentryRes.sent) channels.push('sentry');

  const alertUrl = (options.alertUrl ?? process.env.WEBHOOK_ALERT_URL ?? '').trim();
  if (alertUrl) {
    try {
      const doFetch = options.fetchImpl ?? fetch;
      const res = await doFetch(alertUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `[Rentive Alert] Billing webhook failed: ${input.eventType} (${input.eventKey}) — ${safeReason}`,
          eventKey: input.eventKey,
          eventType: input.eventType,
          reason: safeReason,
          tenantId: input.tenantId ?? null,
          razorpayOrderId: input.razorpayOrderId ?? null,
          razorpayPaymentId: input.razorpayPaymentId ?? null,
        }),
        signal: AbortSignal.timeout(5_000),
      });
      if (res.ok) channels.push('webhook_alert_url');
    } catch {
      // Best-effort only
    }
  }

  if (!options.fetchImpl && isResendConfigured()) {
    const emailRes = await sendEmail({
      to: getAdminAlertEmail(),
      subject: `[Rentive Alert] Billing webhook failed: ${input.eventType}`,
      html: `
        <h2>Billing Webhook Failure</h2>
        <p><strong>Event Type:</strong> ${escapeEmailHtml(input.eventType)}</p>
        <p><strong>Event Key:</strong> ${escapeEmailHtml(input.eventKey)}</p>
        <p><strong>Reason:</strong> ${escapeEmailHtml(safeReason)}</p>
        <p><strong>Tenant ID:</strong> ${escapeEmailHtml(input.tenantId || 'unknown')}</p>
        <p><strong>Order ID:</strong> ${escapeEmailHtml(input.razorpayOrderId || 'unknown')}</p>
        <p><strong>Payment ID:</strong> ${escapeEmailHtml(input.razorpayPaymentId || 'unknown')}</p>
      `,
    });
    if (emailRes.sent) channels.push('email');
  }

  return { alerted: true, channels };
}
