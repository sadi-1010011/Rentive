# Razorpay Subscription Billing

This document describes how Rentive's subscription billing works in production and test mode.

> **Security:** Never commit Razorpay keys or webhook secrets to Git, never prefix them with `VITE_`, and never log secret values or environment-variable names in user-facing UI/responses.

## 1. Architecture (Webhook as Source of Truth)

1. Client calls `POST /api/billing/checkout` (authenticated) to create a Razorpay order.
   - Server records `pending_order_id` and `pending_receipt_reference` on `public.subscriptions` and attaches tenant/plan metadata in order `notes`.
2. Client completes payment in Razorpay Checkout and calls `POST /api/billing/verify` with the Razorpay signature payload.
   - `verify` confirms the payment signature, checks `payment.status === 'captured'`, guards against cross-tenant order replay, and returns `{ activated: false, status: 'confirming' }` if the webhook has not yet finalized activation.
3. **Razorpay sends signed webhook events to `POST /api/billing/webhook`** (raw request body captured in `backend/src/index.ts` for HMAC-SHA256 verification).
   - Events are deduplicated in `public.billing_webhook_events` (service-role only, RLS enabled with zero client policies).
   - Replaying the same webhook event is idempotent and changes nothing.
   - Invalid signatures return `401`; unconfigured webhooks fail closed with `503`.
   - Failed payments (`payment.failed`) never activate a plan.
4. Frontend (`SubscriptionCard`) polls/refetches `GET /api/billing/subscription` and displays upgraded success **only after backend confirmation**; otherwise it shows a "payment received, activating" state.

## 2. Webhook Configuration

Configure Razorpay **Dashboard → Settings → Webhooks** to point to the **backend API**, **not** the Vercel frontend:

- **URL:** `https://<your-backend-host>/api/billing/webhook`
- **Events:** `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`
- **Backend env vars** (server-side only): `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

## 3. Persisted Subscription Fields (`public.subscriptions`)

Added/maintained via `supabase/migrations/20261221_phase_c_growth_and_billing.sql`, `20261224_billing_webhook_idempotency.sql`, and `20261227_billing_receipt_and_period_start.sql`:

- `tenant_id`, `plan_id` (`trial` / `starter` / `growth` / `pro` as configured), `billing_cycle`, `status`
- `trial_ends_at`, `current_period_start`, `current_period_end`
- `pending_order_id`, `pending_receipt_reference`
- `last_payment_amount_paise` (positive check constraint), `last_payment_currency`, `last_receipt_reference` (partial index)
- Razorpay order/payment identifiers

## 4. Verification & Live-Mode Checklist

- Run backend billing tests: `npm --prefix backend test` (includes `backend/src/__tests__/billingWebhook.test.ts` testing raw-body HMAC verification, bad signatures, failed payments, and duplicate replay idempotency).
- Before switching from `rzp_test_*` to `rzp_live_*`:
  - Complete Razorpay live-mode KYC and confirm settlement bank account.
  - Create a separate live-mode webhook pointing to `https://<your-backend-host>/api/billing/webhook` with a live webhook secret.
  - Confirm **Test** and **Live** keys/webhook secrets are never mixed.
  - Confirm GST tax treatment on Rentive subscription fees with your CA.
