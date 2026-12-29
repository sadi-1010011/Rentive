# Failed Billing Webhook Runbook

**Scope:** Recovering from `failed` or `ignored` Razorpay webhook events without double-charging or corrupting subscription state.

> **Never** print or paste Razorpay secrets, webhook secrets, or `SUPABASE_SERVICE_ROLE_KEY` into chat, tickets, or logs.

## 1. Where Alerts Appear

When `POST /api/billing/webhook` fails during processing:
1. A structured JSON log entry (`event: "billing.webhook.failed"`) is written to backend `stderr`.
2. If `SENTRY_DSN` is set, the error is sent to Sentry.
3. If `WEBHOOK_ALERT_URL` is set, a JSON alert payload is POSTed to that webhook (e.g., Slack/Discord).
4. If `RESEND_API_KEY` is set, an email alert is sent to `ADMIN_ALERT_EMAIL`.
5. The row in `public.billing_webhook_events` is marked `status = 'failed'` with a truncated `error_message`.

## 2. Triage SQL (Read-Only)

Run in Supabase SQL Editor:

```sql
SELECT event_key, event_type, status, tenant_id, razorpay_order_id, razorpay_payment_id, error_message, received_at, processed_at
FROM public.billing_webhook_events
WHERE status IN ('failed', 'ignored', 'processing')
ORDER BY received_at DESC
LIMIT 50;
```

Check whether the tenant's subscription and payment history were already updated:

```sql
SELECT tenant_id, plan_id, billing_cycle, status, current_period_start, current_period_end,
       razorpay_order_id, razorpay_payment_id, last_payment_status, pending_order_id
FROM public.subscriptions
WHERE tenant_id = '<TENANT_UUID>';

SELECT id, plan_id, billing_cycle, amount_paise, status, razorpay_payment_id, paid_at, refunded_at
FROM public.subscription_payments
WHERE tenant_id = '<TENANT_UUID>'
ORDER BY paid_at DESC;
```

## 3. Common Root Causes

| Symptom | Cause | Action |
|---|---|---|
| `401 Invalid webhook signature` | Test vs Live webhook secret mismatch, or proxy modifying raw body | Verify Razorpay webhook secret matches `RAZORPAY_WEBHOOK_SECRET` on Render for the exact mode (Test vs Live). |
| `503 Payments temporarily unavailable` | `RAZORPAY_WEBHOOK_SECRET` missing/placeholder on backend | Set the secret on Render and trigger Razorpay retry. |
| `ignored: Order does not belong to tenant` | Cross-tenant order replay or tampered notes | Investigate immediately; do **not** manually activate. |
| `ignored: Amount mismatch` | Plan/cycle amount does not match `PLAN_CATALOG` | Verify in Razorpay Dashboard; refund if erroneous payment. |
| `failed` with RPC error | Migration `20261230_phase2a_launch_gate.sql` missing or transient DB issue | Apply migration (with owner approval) or retry event from Razorpay Dashboard. |

## 4. Safe Replay Procedure

Because `activate_subscription_atomic` locks the `subscriptions` row (`FOR UPDATE`) and enforces uniqueness on `subscription_payments.razorpay_payment_id`, **replaying a webhook is safe and idempotent**:

1. Confirm the payment is truly **`captured`** in Razorpay Dashboard → Payments.
2. Confirm the `event_key` row in `billing_webhook_events` has `status = 'failed'` (not `processed`).
3. Click **Resend** on that event in **Razorpay Dashboard → Settings → Webhooks → Logs**.
4. Verify:
   - Exactly **1** row exists in `public.subscription_payments` for that `razorpay_payment_id`.
   - `public.subscriptions.status = 'active'` and `current_period_end` matches the expected period.
   - Exactly **1** `"Upgraded to ... Plan"` notification was inserted.
