# Read-Only Demo Workspace

Rentive uses a **server-enforced read-only demo** backed by a dedicated, login-banned tenant and HMAC-signed short-lived tokens — never a shared interactive password or real GoTrue JWT.

> **Current Status (25 Dec 2026):** Complete — database migration (`20261226_demo_account_flag.sql`), backend routes/middleware, seeded tenant (`ShutterCraft Rentals (Demo)`), landing **Try Live Demo** CTA (`HeroSection`, `FinalCtaSection`, sticky mobile bar), and Checkpoint 2 end-to-end verification (mint, token attacks, read-only `403`s, IDOR `404`s, exact maths, public invoice payload, and double-reset idempotency) are complete. Redeploy the frontend to expose the button live.

## 1. Security Model

- **Token format:** `rnt_demo.<base64url-payload>.<base64url-hmac>` signed with fixed **HMAC-SHA256** (no algorithm header/negotiation).
- **Payload:** Only `sub` (demo tenant UUID), `iat`, `exp` (**1 hour TTL**), and `scope: "demo_readonly"`.
- **Verification (`backend/src/services/demo.service.ts`):**
  - Requires `DEMO_TOKEN_SECRET` of at least **32 random bytes**; missing/short secret or `DEMO_ENABLED !== 'true'` fails closed with a plain message naming no environment variables.
  - Constant-time signature verification; checks prefix, expiry, scope, and confirms `profiles.is_demo = true` in the DB on every request.
- **Write protection (`backend/src/middlewares/demoReadOnly.middleware.ts`):** Default-deny — every non-`GET`/`HEAD`/`OPTIONS` request authenticated by a demo token returns HTTP **`403`** with a friendly read-only message.
- **No GoTrue login:** `setupDemo.ts` sets `ban_duration: '876600h'` (~100 years) on the demo auth user so password/OAuth sign-in is disabled.
- **DB trigger guard:** `trg_profiles_protect_demo_flags` prevents `anon` / `authenticated` client roles from setting or modifying `is_demo` or `demo_last_reset_at`.
- **Client precedence & gating:** Real Supabase sessions always take precedence over demo tokens; direct Supabase Storage writes are blocked in demo mode; tokens live in `sessionStorage` and clear on logout, expiry, or tab close.

## 2. Environment Variables (Server-Side Only — Never `VITE_*`)

| Variable | Purpose |
|---|---|
| `DEMO_ENABLED` | Set to `"true"` to enable `POST /api/public/demo/session`; `"false"` disables cleanly. |
| `DEMO_TOKEN_SECRET` | Random secret ≥ 32 bytes (generate with `openssl rand -hex 32`). |
| `DEMO_USER_EMAIL` | Dedicated non-personal email used only by `npm --prefix backend run demo:setup`. |
| `CRON_SECRET` | Used in the `x-cron-secret` header for `POST /api/demo/reset` (and daily reminders). |

## 3. One-Time Setup & Seeding

```bash
npm --prefix backend run demo:setup
```

Creates/reuses the banned demo auth user (passing `user_metadata: { is_demo: true, full_name: DEMO_BUSINESS_NAME }` so the `on_auth_user_created` trigger populates the non-null `profiles.business_name`), sets `is_demo = true`, and seeds **ShutterCraft Rentals (Demo)**:

- **Shop settings:** `business_state = Kerala`, fictional GSTIN `32DEMOX0000D1Z5`, `sac_code = null`, `tax_enabled = true`, `tax_rate = 18`.
- **Dataset:** 4 categories, 7 assets, 3 customers, 2 bookings, 8 ledger entries, 1 maintenance log, 2 notifications.
- **Exact maths:**
  - **Active booking:** Total `₹17,700` (tax `₹2,700`), advance `₹7,000` → **Balance due `₹10,700`**, deposit held **`₹10,000`**.
  - **Completed booking:** Total `₹10,030` (tax `₹1,530` → **CGST `₹765` + SGST `₹765`** intra-state Kerala), advance `₹4,000` + balance `₹6,030` → **Balance due `₹0`**, deposit refunded **`₹5,000`**.

## 4. Endpoints & Reset

- **`POST /api/public/demo/session`** (public, rate-limited 20 req / 15 min): Mints a 1-hour `rnt_demo.*` token and triggers a lazy reset if `demo_last_reset_at` is older than **6 hours**.
- **`POST /api/demo/reset`** (header `x-cron-secret`): Idempotent manual reset for the demo workspace. No public Reset button exists in the UI.
