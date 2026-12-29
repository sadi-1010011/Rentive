# Rentive Production Launch-Gate Audit — Phase 1

**Date:** 29 December 2026  
**Scope:** Read-only launch-gate audit for safely onboarding the first paying shops.  
**Targets inspected:** Repository source, configs, build artifacts (`dist/`, `backend/dist/`), and live Supabase project `restive` (`yphomtxxjzkdyynqnurd`, PostgreSQL 17.6, `ap-northeast-1`).  
**Safety note:** No files, production configs, database rows, or secrets were modified during Phase 1. **No secret values appear in this document.**  
**Status:** **STOPPED — awaiting owner decisions** before spend, live keys, domain purchase, production config changes, or migrations/backfills.

---

## 1. Blocker Table

| # | Severity | Area | Evidence | Fix | Owner Decision Needed | Est. Cost |
|---|---|---|---|---|---|---|
| **B1** | **P0 — Blocker** | Razorpay Live Mode & KYC | Local `backend/.env` is **TEST mode** (`rzp_test_`). Render prod env unverified. Live webhook secret separation unverified. | Complete Razorpay live KYC, bank settlement verification, create separate live webhook (`https://<backend>/api/billing/webhook`) for `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`. | Confirm KYC status & approve live keys (owner-only). | Transaction fees only |
| **B2** | **P0 — Blocker** | Backend Hosting (Spin-Down) | No `render.yaml`, `Dockerfile`, `Procfile`, or keep-alive cron in repo. `pg_cron` not installed. Free tier spins down after 15 min idle (breaks webhooks & first-load UX). Cold-start time unmeasured from sandbox; current Render plan unverified. | Upgrade backend web service to **always-on** instance. Free-tier keep-alive cron is a testing workaround only, not production. | Approve always-on hosting plan (e.g., Render Starter). | **\$7/mo** (Render Starter `0.5c-512mb` on Hobby workspace \$0) |
| **B3** | **P0 — Blocker** | Webhook Race Condition | **Live DB proof:** On `2026-12-24`, `payment.captured` (`22:11:49.746Z`) and `order.paid` (`22:11:49.935Z`) both passed `billing_webhook_events` (different `event_key`s) and raced, inserting **2 duplicate `"Upgraded to Starter Plan"` notifications** (`22:11:50.587Z` & `22:11:50.926Z`). | Fix in code + DB: serialize/claim payment activation atomically (unique `razorpay_payment_id` activation guard or Postgres RPC using `SELECT ... FOR UPDATE`) so concurrent `payment.captured` + `order.paid` only activate & notify once. | Approve Phase 2 code + migration. | \$0 |
| **B4** | **P0 — Blocker** | Supabase Backups & Restore Drill | Project `yphomtxxjzkdyynqnurd` active, but plan tier / daily backups / PITR cannot be queried via SQL/MCP (**unverified**). `docs/backup-restore-runbook.md` shows restore drill **PENDING**. `customer-documents` storage bucket has **no automated backup**. | Verify Supabase plan in Dashboard; enable daily backups (Pro includes 7-day daily backups; PITR is optional). Run one staging restore drill before paid onboarding. | Confirm Supabase plan tier & approve Pro/PITR spend. | **\$25/mo** (Supabase Pro, 7-day daily backups). Optional PITR 7-day add-on: **~\$100/mo** |
| **B5** | **P0 — Blocker** | Legal Identity, Domain & `/refund` | Still on `https://rentive-phi.vercel.app` (`index.html`, `src/constants/index.ts:427`, `public/sitemap.xml`, `public/robots.txt`, `backend/src/index.ts:51`, `backend/src/controllers/reminders.controller.ts:122`). Support email is `rentive.hub@gmail.com`. Missing legal entity name, registered address, GSTIN, governing law/jurisdiction, and dedicated `/refund` page (often checked during Razorpay live KYC). `rentive.ai` collision flagged in `docs/security-and-exports.md`. | Purchase cleared custom domain + business email; add entity details/address/GSTIN + jurisdiction + `/refund` page once supplied by owner/counsel. | Clear trademark/domain, buy domain, supply legal entity/address/GSTIN/CA guidance. | ~\$10–\$20/yr domain + ~\$0–\$6/mo email |
| **B6** | **P1 — High** | Observability & Failed Webhook Alerts | Zero error tracking (no Sentry/OTel; `SENTRY_DSN` missing in `backend/.env`), no uptime monitor configured, no alert when `billing_webhook_events` records `failed`/`ignored`. Only plain `stderr` logs exist. | Add structured error logging + Sentry (optional free tier) or webhook-failure alert hook + external uptime monitor hitting `GET /health` every 1–5 min. Create webhook-failure runbook. | Approve monitoring tool choice (free tiers exist). | \$0–\$29/mo (free tiers available) |
| **B7** | **P1 — High** | Subscription History, Receipts & Cancel Flow | Uses one-time Razorpay **Orders** API (no auto-renewal, no `subscription.cancelled`/`halted`/`paused` webhook events, no Cancel button in UI). `subscriptions` overwrites latest payment fields — no `payment_history` table and no downloadable GST receipt/tax invoice PDF for Rentive SaaS billing. | Phase 2: add `payment_history` log + downloadable receipt (or confirm manual GST invoicing until volume grows); clarify one-time prepaid renewal vs auto-pay in UI/Terms; show exact annual total (`₹9,588/yr`) on `SubscriptionCard`. | Decide: keep prepaid Orders (manual renew) vs migrate to Razorpay Subscriptions API, and confirm SaaS GST invoice format with CA. | \$0 |
| **B8** | **P1 — High** | 30-Day Deletion Automation | `PrivacyPolicy.tsx`, `TermsOfService.tsx`, and FAQ promise deletion/anonymisation **30 days after expiry/cancellation**, but `pg_cron` is not installed and no deletion job exists. Also missing from `PricingSection.tsx` pricing note. | Add 30-day retention note to `PricingSection.tsx`. Build dry-run-first deletion cron endpoint + explicit manual runbook (no destructive auto-delete until owner enables it). | Approve manual runbook vs automated dry-run job + retention policy sign-off. | \$0 |
| **B9** | **P1 — High** | Rate Limits, Timeouts & Cron Secret Compare | `GET /api/public/invoices/:token` has no dedicated rate limit (only global 300/15m). `POST /api/billing/webhook` sits **inside** the global 300/15m IP limiter (risks `429` on webhook retry bursts). `reminders.controller.ts:18` uses `!==` instead of `crypto.timingSafeEqual` for `CRON_SECRET`. Outgoing `fetch()` calls in `razorpay.service.ts` & `email.service.ts` have **no timeout**. | Exempt `/api/billing/webhook` from IP limiter (already HMAC-verified), add strict limiter on `/api/public/invoices/:token`, reuse `verifyCronSecret` in `reminders.controller.ts`, add `AbortSignal.timeout(10_000)` on external `fetch()`. | Approve Phase 2 code changes. | \$0 |
| **B10** | **P2 — Medium** | Public Invoice Token Expiry/Revocation | `share_token` uses 18 random bytes base64url (144-bit entropy; live DB `min_len = 24, max_len = 32` — strong, unenumerable). **No expiry or revocation endpoint** exists. | Add optional `share_token_expires_at` / regenerate-or-revoke endpoint so shops can invalidate leaked links. | Confirm desired default TTL (or never-expire with revoke). | \$0 |
| **B11** | **P2 — Medium** | Supabase Auth & RLS Policy Polish | Security advisor reports **`auth_leaked_password_protection` disabled** (`WARN`). Policies on `customer_documents`, `notifications`, and `profiles` use `{public}` instead of `{authenticated}`, and `UPDATE` policies on `notifications`/`profiles` have `with_check: null`. | Toggle leaked-password protection in Supabase Auth Dashboard; tighten policy `roles` to `authenticated` + add explicit `WITH CHECK` clauses. | Owner toggles Auth setting (or approves migration). | \$0 |
| **B12** | **P2 — Medium** | Local `.env.production` & Env Hygiene | `.env.production` (gitignored by `.env*`) contains placeholders and **`VITE_API_URL="http://localhost:3001/api"`** (risky if built locally). Local `.env` contains `EMAIL` and `PASSWORD` keys (gitignored). `backend/.env` is missing `CRON_SECRET`, `CORS_ORIGIN`, `RESEND_API_KEY`, `ADMIN_ALERT_EMAIL`, `NODE_ENV`, `SENTRY_DSN` (local only; Render env unverified). | Remove unused `EMAIL`/`PASSWORD` from local `.env`, fix local `.env.production` API URL if used, verify all prod env vars in Render/Vercel dashboards. | Owner confirms Render/Vercel env vars. | \$0 |
| **B13** | **P2 — Medium** | Export Completeness & Non-IANA Timezones | `GET /api/auth/export` covers `assets`, `customers`, `bookings`, `payments`, `invoices` metadata (JSON/CSV, formula-safe, strips `share_token`, audit-logged) but omits `categories`, `maintenance_logs`, `notifications`, and `customer-documents` binaries. Live DB has **`6` non-demo profiles still on non-IANA `timezone = 'PST'`**. | Optionally add `categories` & `maintenance_logs` to export. Remind/prompt owners of the 6 `PST` profiles to confirm `America/Los_Angeles` vs `Asia/Kolkata` in Settings. | Confirm scope of export & any manual TZ follow-up. | \$0 |
| **B14** | **P3 — Low** | Landing Copy Nits | `FeatureShowcase.tsx:237` says *"PDF invoice link attached"* (WhatsApp `wa.me` cannot attach files). `src/constants/marketing.ts:244` FAQ says *"once the updated invoicing release is live on your workspace"* (stale beta copy). `PricingSection.tsx` omits the 30-day retention note. | Update copy in Phase 2 for accuracy and consistency. | Approve Phase 2 copy tweaks. | \$0 |

---

## 2. Detailed Findings by Area

### 2.1 Backend Reliability
- **Render plan / spin-down / cold-start:** Current Render plan and measured cold-start latency are **unverified** (no Render config in repo and no outbound network access from sandbox). If on Render Free, instances spin down after 15 min idle (30–60s cold starts; delayed/missed webhooks).
- **Health endpoints:**
  - `GET /health` (`backend/src/index.ts:36-38`) is **fast, unauthenticated, performs no DB work, and is mounted before `apiLimiter` and CORS** — ready for uptime monitors.
  - `GET /api/health` is mounted after `apiLimiter` and CORS (also no DB work).
- **Timeouts & retries:**
  - Frontend (`src/lib/api.ts`): Axios `timeout: 15_000` (15s).
  - React Query (`src/lib/queryClient.ts`): `3` retries on transient errors with `2s → 4s → 8s` backoff (up to ~74s worst-case during cold start).
  - Backend: **No timeouts** on `fetch()` calls to Razorpay (`createRazorpayOrder`) or Resend (`sendEmail`).
- **Keep-alive cron:** None in `.github/workflows`, and `pg_cron` is not installed in Supabase. Do **not** rely on free-tier keep-alive pings for production.
- **Recommended production option:** **Render Starter (`0.5c-512mb`) at \$7/mo** (Hobby workspace \$0/mo) — always-on, zero spin-down.

### 2.2 Razorpay Subscription Readiness
- **Test vs live separation:** Local `backend/.env` has `RAZORPAY_KEY_ID` in **TEST mode (`rzp_test_`)**, plus `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` set. Keys are server-side only (no `VITE_` exposure). Production Render env vars remain unverified.
- **Webhook signature verification:** Raw body captured in `backend/src/index.ts:81-89`, verified using HMAC-SHA256 + `crypto.timingSafeEqual` in `backend/src/services/razorpay.service.ts:126-136`. Invalid signatures return `401`; unconfigured webhooks fail closed with `503`.
- **Webhook idempotency:** `public.billing_webhook_events` (RLS enabled, zero client policies) deduplicates by `event_key`. **Live race bug found (B3):**
  - `payment.captured`: `received_at = 2026-12-24 22:11:49.746252+00`, `processed_at = 22:11:49.812+00`
  - `order.paid`: `received_at = 2026-12-24 22:11:49.935411+00`, `processed_at = 22:11:49.99+00`
  - Resulting notifications: **2 duplicate `"Upgraded to Starter Plan"` rows** at `22:11:50.587188+00` and `22:11:50.926305+00`.
- **Payment → plan persistence:** `public.subscriptions` persists `plan_id`, `billing_cycle`, `status`, `current_period_start`, `current_period_end`, `last_payment_amount_paise`, `last_payment_currency`, `last_receipt_reference`, `razorpay_order_id`, and `razorpay_payment_id`. **Gap:** No `payment_history` table (overwrites on renewal) and no downloadable GST receipt/tax invoice PDF for Rentive SaaS billing.
- **Failed / expired / cancelled states:** `payment.failed` never activates a plan. `resolveEffectiveSubscriptionStatus` lazily flips `trialing`/`active` → `expired` on read. `refund.processed` sets `last_payment_status = 'refunded'` without altering subscription status. **Gap:** Uses one-time **Orders API** (not Subscriptions API), so there is no auto-renewal, no `subscription.cancelled`/`halted`/`paused` webhook handling, and no self-serve Cancel button in UI.
- **GST-inclusive pricing:** `PLAN_CATALOG` charges exact displayed INR prices in paise with zero extra GST added:
  - Starter: ₹999/mo (`99900`) · ₹9,588/yr (`958800`, shown as ₹799/mo eq.)
  - Growth: ₹2,499/mo (`249900`) · ₹23,988/yr (`2398800`, shown as ₹1,999/mo eq.)
  - Business: ₹4,999/mo (`499900`) · ₹47,988/yr (`4798800`, shown as ₹3,999/mo eq.)
- **Earlier "payment succeeded but not active" root cause:**
  - Live `public.subscriptions` snapshot (3 rows total):
    1. `starter / monthly / active / captured` — `last_payment_amount_paise = 99900`, `has_receipt = true` (Dec 24 test that hit the B3 race).
    2. `growth / annual / active / null` — demo/manual row (no Razorpay IDs).
    3. `growth / annual / active` with **`last_payment_status = 'pending'`, `has_pending_order = true`, `pending_equals_active_order = false`, `updated_at = 2026-12-26 04:59:22.024+00`**, and **no webhook row in `billing_webhook_events` after `2026-12-24`**.
  - Because `verifyPayment` intentionally refuses to activate without a webhook, any checkout whose webhook never arrived (abandoned checkout, wrong URL/secret, or sleeping/unreachable backend) stays stuck at `pending` / `confirming`. **Owner action:** check the Dec 26 order ID in Razorpay Dashboard → Orders & Webhooks → Delivery Logs.
- **Owner-only KYC / live activation checklist** (status **unverified**):
  1. Complete Razorpay Business KYC + settlement bank account verification.
  2. Switch Dashboard to **Live Mode** and generate `rzp_live_*` key ID + secret (never share in chat or Git).
  3. Create a **separate Live Webhook** pointing to `https://<your-backend-host>/api/billing/webhook` with a live webhook secret, subscribed to `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`.
  4. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` on Render (never mix test & live values).
  5. Confirm GST treatment / SAC code / tax invoice format on Rentive SaaS fees with a CA.

### 2.3 Security
- **Demo token / API surface:**
  - Format: `rnt_demo.<payload>.<hmac>` (HMAC-SHA256, 1h TTL, constant-time verify).
  - Not a Supabase GoTrue JWT → rejected by Supabase REST, Storage, and RPC.
  - Demo auth user banned (`876600h`); `trg_profiles_protect_demo_flags` blocks client writes to `is_demo` / `demo_last_reset_at`.
  - `requireAuth` + `blockDemoWrites` default-denies all non-`GET/HEAD/OPTIONS` API requests with HTTP `403`.
  - `uploadTenantFile` (`src/lib/storage.ts:56-58`) blocks demo Storage uploads client-side; `exportWorkspaceData` returns `403` server-side.
- **Tenant isolation / IDOR:**
  - All Express controllers scope via `requireTenantId(req)` and verify foreign ownership (`verifyCustomerOwnership`, `assets!inner(tenant_id)`).
  - All 17 tables in `public` have `rls_enabled = true` (13 have 0 client policies — backend service-role only).
  - Only `handle_new_user` is `SECURITY DEFINER`; `anon` and `authenticated` have `EXECUTE = false` on it and on all atomic booking/ledger RPCs.
  - `customer-documents` bucket is private (`public = false`, 10 MB, JPEG/PNG/WebP/PDF) with folder-scoped RLS and 5-minute signed URLs.
  - Hardening note: `customer_documents`, `notifications`, and `profiles` policies target `{public}` instead of `{authenticated}`, and `UPDATE` policies on `notifications` / `profiles` lack explicit `WITH CHECK`.
  - Supabase Security Advisor warning: `auth_leaked_password_protection` is disabled.
- **Public invoice tokens:**
  - `crypto.randomBytes(18).toString('base64url')` → 144-bit entropy (live DB `min_token_len = 24, max_token_len = 32`; 11 bookings currently have share tokens).
  - Missing: expiry, revocation endpoint, and dedicated per-route rate limit.
- **Rate limits & cron auth:**
  - Global `/api` limiter: 300 req / 15 min per IP.
  - `/api/public/waitlist` & `/api/public/contact`: 25 req / 15 min.
  - `/api/public/demo/session`: 20 req / 15 min.
  - Gap: `POST /api/billing/webhook` sits inside the global IP limiter (risks `429` during retry bursts).
  - Gap: `reminders.controller.ts:18` compares `CRON_SECRET` with `!==` instead of `crypto.timingSafeEqual` (`verifyCronSecret`).
- **Secrets scan (locations only, no values):**
  - Repo source, `dist/`, and `backend/dist/`: **CLEAN** (no live keys, service-role JWTs, private keys, or `VITE_*SECRET*`).
  - `.env.example`, `.env.production`, `backend/.env.example`: template placeholders/comments only (no secrets).
  - `backend/src/__tests__/demo.test.ts:267`: unit-test fixture string only.
  - `.gitignore` properly ignores `.env*` while keeping `!.env.example`.

### 2.4 Data Safety
- **Supabase backups / PITR:** Active plan tier, daily backup status, and PITR **unverified** (must confirm in Supabase Dashboard).
  - Supabase Pro: **\$25/mo** (7-day daily backups included).
  - Optional PITR 7-day add-on: **~\$100/mo**.
  - `customer-documents` Storage bucket is **not** included in SQL backups.
- **Restore drill:** Not yet performed (`docs/backup-restore-runbook.md`).
- **Export completeness:** `GET /api/auth/export?format=json|csv` exports `assets`, `customers`, `bookings`, `payments`, and `invoices` metadata (formula-injection safe, strips `share_token`, audit-logged). Excludes `categories`, `maintenance_logs`, `notifications`, binary ID files, and auth credentials.
- **30-day deletion automation:** Not automated (`pg_cron` not installed, no scheduled job). Only immediate self-serve `DELETE /api/auth/account` exists.
- **Backup tables (`_backup_*_before_time_migration`):**
  - `_backup_bookings_before_time_migration`: 49 rows, `rls_enabled = true`, 0 policies, grants revoked from `PUBLIC`/`anon`/`authenticated` (`service_role` only).
  - `_backup_payments_before_time_migration`: 135 rows, `rls_enabled = true`, 0 policies, grants revoked from `PUBLIC`/`anon`/`authenticated` (`service_role` only).
  - Retain 30 days post-verification, then drop explicitly.
- **Pickup/return migration & rollback:**
  - Migration `20261228203019_booking_pickup_return_time` applied.
  - Live DB: `49` total bookings, `0` with `pickup_at IS NULL`, `43` marked `is_legacy_migrated = true`.
  - `6` non-demo profiles remain on non-IANA `timezone = 'PST'` (owner follow-up needed to confirm `America/Los_Angeles` vs `Asia/Kolkata`).
  - Manual rollback script exists at `supabase/audit/rollback_20261230_booking_pickup_return_time.sql` (requires restoring `20261229_gst_snapshot_immutable.sql` RPC definitions first).

### 2.5 Observability
- `pg_stat_statements` (`1.11`) enabled for slow-query analysis.
- No Sentry / error tracker, no uptime check config, no failed-webhook alert, no admin health page.
- Runbooks exist for backup/restore, security/exports, billing, and demo; missing runbooks for failed webhooks and 30-day deletion.

### 2.6 Trust / Legal Surface & Landing Claims Audit
- **Clean:** No fake testimonials/reviews/ratings; sample data clearly labeled (`Sample data`, `(Sample)`); mobile apps honestly marked *coming soon*; WhatsApp honestly labeled *one-tap manual sharing (automated API not live yet)*; GST-inclusive pricing matches backend `PLAN_CATALOG`; no unverified compliance/SLA claims.
- **Needs attention:**
  - Domain hardcoded to `https://rentive-phi.vercel.app` (6 files).
  - Support email is `rentive.hub@gmail.com`.
  - Legal entity name, registered address, GSTIN, governing law/jurisdiction missing from Privacy/Terms/Footer/Contact/About.
  - No dedicated `/refund` page (often expected by Razorpay live KYC reviewers).
  - `rentive.ai` trademark/domain collision flagged in `docs/security-and-exports.md`.
  - Minor copy nits (B14): `FeatureShowcase.tsx:237` (*"link attached"*), `src/constants/marketing.ts:244` (stale beta wording for GST split), `PricingSection.tsx` missing 30-day retention note.

---

## 3. Recommended Launch Sequence

### Phase 2A — Code Fixes Ready After Approval (No Spend Required)
1. **Atomic webhook activation (B3):** DB-level guard / RPC (`SELECT ... FOR UPDATE`) so concurrent `payment.captured` + `order.paid` never double-activate or insert duplicate notifications.
2. **Security & reliability hardening (B9, B10):** Exempt `/api/billing/webhook` from IP limiter; add strict rate limit on `GET /api/public/invoices/:token`; reuse `verifyCronSecret` in `reminders.controller.ts`; add `AbortSignal.timeout(10_000)` to Razorpay/Resend `fetch()`; optional invoice token expiry/revocation.
3. **Observability scaffolding (B6):** Optional Sentry hook gated by `SENTRY_DSN`, structured webhook-failure log/alert helper, and webhook-failure + 30-day-deletion runbooks.
4. **Subscription UX & copy polish (B7, B8, B14):** Show full annual charge (`₹9,588/yr`) on `SubscriptionCard`, add 30-day retention note to `PricingSection`, fix *"attached"* & stale GST beta copy in FAQ, add `/refund` page linked from Terms & Footer.
5. **RLS / export hardening (B11, B13):** Tighten policy roles to `authenticated` + explicit `WITH CHECK` on `profiles`, `notifications`, and `customer_documents`; optionally add `categories` & `maintenance_logs` to workspace export.
6. **Tests & verification:**
   - Duplicate / concurrent webhook does not double-activate or duplicate notifications.
   - Failed payment never activates.
   - Demo write attempts rejected server-side (`403`).
   - Cross-tenant ID access rejected (`404`).
   - Public invoice token cannot enumerate.
   - `GET /health` fast, unauthenticated, no DB work.
   - Run full test, typecheck, and lint suites + document rollback plan.

### Phase 2B — Owner-Only Actions Before First Paying Shop
1. **Hosting spend:** Upgrade Render backend to **Starter (\$7/mo)** always-on.
2. **Supabase backups & restore drill:** Confirm current plan tier; upgrade to **Pro (\$25/mo)** for 7-day daily backups (PITR optional **~\$100/mo**); run one staging restore drill.
3. **Razorpay live KYC & webhook:** Complete KYC, configure Live webhook URL + secret, inspect the Dec 26 pending order in Razorpay Dashboard, confirm SaaS GST invoicing with CA.
4. **Domain, email & legal:** Clear `rentive.ai` trademark risk, purchase custom domain + business email, supply legal entity name, registered address, GSTIN, and governing law/jurisdiction.
5. **Dashboard toggles & env audit:** Enable Supabase Auth *Leaked Password Protection*; confirm Render prod env (`NODE_ENV=production`, `CORS_ORIGIN`, `CRON_SECRET`, `RESEND_API_KEY`, Razorpay keys, demo secrets); configure uptime monitor on `GET /health` (e.g., UptimeRobot / Better Stack).
6. **Timezone follow-up:** Ask owners of the 6 non-demo `PST` profiles to confirm their shop timezone in Settings.

---

## 4. Owner Approval Checklist (Required to Start Phase 2)

- [ ] **Code changes go-ahead:** Approve Phase 2 code fixes + small migration (atomic webhook activation, RLS tightening).
- [ ] **Hosting & DB spend:** Render Starter (\$7/mo)? Supabase Pro (\$25/mo)? Skip PITR (~\$100/mo) for now?
- [ ] **Billing model:** Keep prepaid one-time **Orders** (manual renewal + receipt history) vs migrate to Razorpay Subscriptions API?
- [ ] **Legal / domain inputs:** Ready to supply custom domain, support email, entity name, address, GSTIN, and jurisdiction — or keep explicit placeholders until supplied?
- [ ] **Deletion policy:** Manual 30-day deletion runbook (recommended initially) vs dry-run-only cron endpoint?
- [ ] **Error tracking:** Add Sentry hook (free tier DSN later) vs structured logs + alert webhook only?
