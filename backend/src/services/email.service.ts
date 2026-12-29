/**
 * Graceful Resend email helper (uses native fetch — zero extra dependencies).
 * When RESEND_API_KEY is not configured yet, logs a safe skip status without throwing.
 */

export interface SendEmailInput {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
}

export interface SendEmailResult {
  sent: boolean;
  configured: boolean;
  id?: string;
  error?: string;
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && !process.env.RESEND_API_KEY.includes('placeholder'));
}

export function getAdminAlertEmail(): string {
  return process.env.ADMIN_ALERT_EMAIL || 'rentive.hub@gmail.com';
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  if (!isResendConfigured()) {
    return { sent: false, configured: false };
  }

  const from = process.env.RESEND_FROM_EMAIL || 'Rentive <onboarding@resend.dev>';

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(input.to) ? input.to : [input.to],
        subject: input.subject,
        html: input.html,
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return {
        sent: false,
        configured: true,
        error: `Resend HTTP ${response.status}: ${text.slice(0, 200)}`,
      };
    }

    const payload = (await response.json().catch(() => ({}))) as { id?: string };
    return { sent: true, configured: true, id: payload.id };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Unknown email error',
    };
  }
}

export function escapeEmailHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
