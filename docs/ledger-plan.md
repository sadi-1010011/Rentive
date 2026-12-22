# Implementation Plan: Payment Ledger as Single Source of Truth

## Goal & Current Bugs

Make `public.payments` the **sole source of truth** for every monetary movement on a booking. All balances, refundable deposits, dashboard collected revenue, receivables, analytics, and invoices will be derived strictly from ledger rows — with **no separately stored totals**.

### Root Causes Found in the Current Codebase

1. **Payments bypass the ledger:** `handleRecordPayment` in [Bookings.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/Bookings.tsx#L526-L547) calls `PUT /bookings/:id` with `{ advance_paid: newAdvance }` instead of `POST /bookings/:id/payments`. The displayed balance drops, while `public.payments` has **no row**.
2. **Stored totals drift from the ledger:** `bookings.total_amount`, `bookings.advance_paid`, and `bookings.security_deposit` are read across the UI, PDF invoices, public invoices, analytics, and `reminders.controller.ts` ([booking.controller.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/controllers/booking.controller.ts#L50-L72), [public.controller.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/controllers/public.controller.ts#L105-L115), [pdfGenerator.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/lib/pdfGenerator.ts#L188-L225)).
3. **Rent charges and extensions have no ledger rows:** `createBooking` inserts an `advance` row inside a swallowed `try/catch` (and inserts **no** `rent_charge` or `deposit_hold` row), while `extendBooking` and `updateBooking` mutate `bookings.total_amount` directly without posting ledger rows.
4. **Fees do not affect balance due — and silently deduct from deposit:** `summarizePayments` in [booking.service.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/services/booking.service.ts#L278-L328) computes `depositBalance = held - refunded - damageFees`, while every UI balance formula computes `booking.total - booking.advancePaid` (ignoring both `late_fee` and `damage_fee`).
5. **Revenue counts unpaid booking value and excludes fees:** Both [Dashboard.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/Dashboard.tsx#L65-L75) and `getRealizedRevenue` in [analytics.service.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/services/analytics.service.ts#L71-L83) count full `booking.total` for `Active` / `Out for Delivery` / `Completed` bookings (even when unpaid), bucket by `booking.created_at` instead of `payment.paid_at`, and ignore fees completely.

---

## Ledger Accounting Model

Keep the existing positive-only constraint `amount numeric(12, 2) NOT NULL CHECK (amount > 0)` so every ledger row represents an explicit, unambiguous movement.

### Ledger Entry Kinds (`public.payments.kind`)

| Kind | Category | Effect on Charges / Balance | Effect on Collected Revenue | Effect on Refundable Deposit |
|---|---|---|---|---|
| `rent_charge` | Charge | **+** increases `rentCharged` & `amountDue` | — | — |
| `rent_credit` | Charge Reversal | **−** decreases `rentCharged` & `amountDue` | — | — |
| `late_fee` | Fee Charge | **+** increases `lateFees` & `amountDue` | — | — |
| `damage_fee` | Fee Charge | **+** increases `damageFees` & `amountDue` | — | — |
| `advance` | Payment | **−** reduces `amountDue` | **+** counts on `paid_at` | — |
| `balance` | Payment | **−** reduces `amountDue` | **+** counts on `paid_at` | — |
| `deposit_hold` | Liability In | — | — (NOT revenue) | **+** increases `depositRefundable` |
| `deposit_refund` | Liability Out | — | — (NOT revenue) | **−** decreases `depositRefundable` |
| `deposit_applied` | Settlement | **−** reduces `amountDue` | **+** counts on `paid_at` | **−** decreases `depositRefundable` |

> [!IMPORTANT]
> **No double-charging:** `damage_fee` and `late_fee` **only** increase `totalCharged` / `amountDue`. They **never** automatically reduce `depositRefundable`. A fee is settled out of the deposit **only** when the operator explicitly records a `deposit_applied` row, which atomically reduces `depositRefundable`, reduces `amountDue`, and records `collected` revenue once.

### Exact Formulas (computed in integer paise/cents, returned rounded to 2 decimals)

Every row has `amount > 0` and `direction IN (1, -1)` (default `1` for normal entries, `-1` for append-only reversals). Define `signedAmount = round(amount * 100) * direction`:

```text
rentCharged       = sum(rent_charge) - sum(rent_credit)        // using signedAmount
lateFees          = sum(late_fee)
damageFees        = sum(damage_fee)
extraFees         = lateFees + damageFees
totalCharged      = rentCharged + extraFees

paymentsCollected = sum(advance) + sum(balance)
depositApplied    = sum(deposit_applied)
collected         = paymentsCollected + depositApplied

amountDue         = max(0, totalCharged - collected)
overpaid          = max(0, collected - totalCharged)

depositHeld       = sum(deposit_hold)
depositRefunded   = sum(deposit_refund)
depositBalance    = max(0, depositHeld - depositRefunded - depositApplied)   // depositRefundable
```

### Walkthrough of the Required Test Scenario

```mermaid
flowchart LR
  A["Step 1: rent_charge 2950, deposit_hold 5000, advance/balance 1000, late_fee 500, damage_fee 750"] --> B["totalCharged: 4200, collected: 1000, amountDue: 3200, depositBalance: 5000"]
  B --> C["Step 2: deposit_applied 3200"]
  C --> D["totalCharged: 4200, collected: 4200, amountDue: 0, depositBalance: 1800"]
```

- **Before applying deposit:**
  - `totalCharged = 2950 + 500 + 750 = 4200`
  - `collected = 1000`
  - `amountDue = 4200 - 1000 = 3200`
  - `depositBalance (refundable) = 5000`
- **After applying `3200` deposit (`deposit_applied: 3200`):**
  - `totalCharged = 4200`
  - `collected = 1000 + 3200 = 4200`
  - `amountDue = 4200 - 4200 = 0`
  - `depositBalance (refundable) = 5000 - 3200 = 1800`

### Lifecycle Rules

- **Draft bookings:** Do **not** write a `rent_charge` while `status = 'Draft'`. Quotes are excluded from receivables until confirmed.
- **Draft → Confirmed:** Write a `rent_charge` row for the server-calculated authoritative amount.
- **Extend booking / Pricing edit on confirmed booking:** Compute `delta = newAuthoritativeRentTotal - currentRentCharged`. If `delta > 0`, insert `rent_charge` (`amount: delta`). If `delta < 0`, insert `rent_credit` (`amount: abs(delta)`).
- **Cancellation:** If `currentRentCharged > 0`, insert a `rent_credit` row for `currentRentCharged` (`note: 'Booking cancelled — rental charge reversed'`). Existing payments/deposits stay intact in the ledger so refunds or retained fees are visibly accurate (`overpaid` / `depositBalance`).
- **Append-only reversals (no hard deletes):** Every ledger row is immutable. Reversing an entry inserts a new row with `kind = original.kind`, `amount = original.amount`, `method = original.method`, `direction = -1`, `reversal_of = original.id`, `paid_at = now()`, and a reason `note`.
  - Enforced in Postgres via `UNIQUE` partial index on `reversal_of` (each entry can be reversed at most once) and a `CHECK` constraint linking `direction = -1` ↔ `reversal_of IS NOT NULL` (so a reversal can never itself be reversed).
  - System rows (`rent_charge` / `rent_credit`) cannot be manually reversed from the UI — they are managed strictly by booking lifecycle changes.
  - Reversing a `deposit_hold` requires `depositBalance >= original.amount` (cannot reverse a hold that has already been applied or refunded without reversing those settlements first).
  - Reversing an `advance` / `balance` / `deposit_applied` reduces collected revenue on the reversal's `paid_at` date and restores `amountDue` (and `depositBalance` for `deposit_applied`).
- **Revenue & Receivables:**
  - **Collected Revenue** for any time window = `sum(amount)` where `kind IN ('advance', 'balance', 'deposit_applied')` and `paid_at` is inside the window.
  - **Receivables** = `sum(amountDue)` across all tenant bookings with `amountDue > 0`.
  - **Deposit Liability** = `sum(depositBalance)` across all tenant bookings (displayed separately from revenue).

---

## Phased Implementation Plan

### Phase 1 — Database Schema, Atomic RPCs & Backfill (Expand)

Create new idempotent migration `supabase/migrations/20261222_ledger_single_source_of_truth.sql`:

1. **Extend `public.payments` schema** (safely inside `DO $$` blocks per Postgres migration best practices):
   - Expand `kind` check constraint to allow:
     `'rent_charge'`, `'rent_credit'`, `'advance'`, `'balance'`, `'deposit_hold'`, `'deposit_refund'`, `'deposit_applied'`, `'damage_fee'`, `'late_fee'`.
   - Add append-only reversal columns & constraints:
     ```sql
     ALTER TABLE public.payments
       ADD COLUMN IF NOT EXISTS direction smallint NOT NULL DEFAULT 1,
       ADD COLUMN IF NOT EXISTS reversal_of uuid NULL REFERENCES public.payments(id) ON DELETE RESTRICT;

     -- CHECK: direction IN (1, -1)
     -- CHECK: (direction = -1 AND reversal_of IS NOT NULL) OR (direction = 1 AND reversal_of IS NULL)
     CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_reversal_of_unique
       ON public.payments (reversal_of)
       WHERE reversal_of IS NOT NULL;
     ```
2. **Add composite index for fast collections/revenue & analytics queries:**
   ```sql
   CREATE INDEX IF NOT EXISTS idx_payments_tenant_kind_paid_at
     ON public.payments (tenant_id, kind, paid_at DESC);
   ```
   *(Complements existing `idx_payments_booking_paid_at` and `idx_payments_tenant_paid_at`.)*
3. **Create a `security_invoker = true` summary view** `public.booking_ledger_summary` aggregating `public.payments` per `(tenant_id, booking_id)` using `amount * direction` and the exact formulas above so SQL queries, views, and dashboards share one authoritative calculation.
4. **Add atomic Postgres RPCs** (all `security invoker`, `set search_path = ''`, granted only to `service_role`):
   - `add_payment_ledger_entry_atomic(p_tenant_id, p_booking_id, p_amount, p_kind, p_method, p_note, p_paid_at)`:
     Locks the parent `bookings` row with `SELECT id FROM public.bookings WHERE id = p_booking_id AND tenant_id = p_tenant_id FOR UPDATE` before validating:
     - `deposit_applied`: `p_amount <= depositBalance` AND `p_amount <= amountDue`
     - `deposit_refund`: `p_amount <= depositBalance`
     Prevents concurrent requests from double-applying or over-refunding the same deposit.
   - `reverse_payment_ledger_entry_atomic(p_tenant_id, p_booking_id, p_payment_id, p_reason)`:
     Locks the parent `bookings` row `FOR UPDATE`, verifies the target row exists, is not already a reversal (`direction = 1`), is not already reversed, is not a system row (`rent_charge` / `rent_credit`), and if `kind = 'deposit_hold'`, enforces `depositBalance >= original.amount`. Inserts the compensating `direction = -1` row atomically.
   - Update `create_booking_atomic(p_booking, p_asset_ids, p_initial_ledger)` so booking row, `booking_assets`, `rent_charge` (if non-`Draft` & `> 0`), `advance` (if `> 0`), and `deposit_hold` (if `> 0`) all commit or roll back in **one transaction** (no swallowed `try/catch`).
   - Update `update_booking_atomic(...)` to accept optional ledger delta row(s) (`rent_charge` / `rent_credit` on draft confirmation, extension, pricing edit, or cancellation) inside the same transaction.
5. **Idempotent historical backfill + read-only `damage_fee` audit query:**
   - Insert `rent_charge` for every non-`Draft`, non-`Cancelled` booking with `COALESCE(total_amount, 0) > 0` and no existing `rent_charge`/`rent_credit` rows.
   - Insert `advance` for every booking with `COALESCE(advance_paid, 0) > 0` and no existing `advance`/`balance` rows (re-runs safely).
   - Insert `deposit_hold` for every booking with `COALESCE(security_deposit, 0) > 0` and no existing `deposit_hold` rows.
   - **Read-only audit query (NO auto-mutation):** Ship a companion SQL audit query (`supabase/audit/legacy_damage_fees_audit.sql`) listing every booking that has legacy `damage_fee` rows alongside `deposit_held`, `deposit_refunded`, `amount_due`, and booking status so each can be reviewed and settled deliberately via `deposit_applied` or `balance`.
6. **Update [database.types.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/types/database.types.ts)** with the new columns, view, and RPC signatures.

---

### Phase 2 — Backend Ledger Service, Controllers & Dashboard Metrics

1. **Create shared ledger summary module** (or expand `summarizePayments` in [booking.service.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/services/booking.service.ts#L268-L328)):
   - Convert amounts to integer paise (`Math.round(num * 100)`) internally to prevent floating-point drift.
   - Return full `PaymentSummary`:
     `rentCharged`, `lateFees`, `damageFees`, `extraFees`, `totalCharged`, `paymentsCollected`, `depositApplied`, `collected`, `amountDue`, `overpaid`, `depositHeld`, `depositRefunded`, `depositBalance`.
   - Export `isRevenueCollectionKind(kind)` (`'advance' | 'balance' | 'deposit_applied'`).
   - Add `attachLedgersToBookings(supabase, tenantId, bookings)` helper that batch-fetches `payments` (or reads `booking_ledger_summary` view) for the returned booking IDs in **one query** (no N+1) and attaches `ledger` to every booking.
2. **Refactor [booking.controller.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/controllers/booking.controller.ts):**
   - **Delete `syncAdvancePaidFromLedger`** completely.
   - `getBookings` & `getBookingById`: attach derived `ledger` from `public.payments`.
   - `createBooking`: insert booking + `booking_assets` + initial `rent_charge` / `advance` / `deposit_hold` rows atomically via RPC (stop relying on `bookings.advance_paid` / `security_deposit` / `total_amount` as state).
   - `updateBooking`:
     - Stop accepting `advance_paid` and `security_deposit` mutations on `PUT /bookings/:id` (return `400` with a clear message pointing to `POST /bookings/:id/payments`, or ignore during a brief transition window — see Open Questions).
     - On `Draft → Confirmed`, post `rent_charge`.
     - On pricing change for a confirmed booking, post `rent_charge` or `rent_credit` delta.
     - On transition to `Cancelled`, post `rent_credit` for remaining `rentCharged`.
   - `extendBooking`: compute `delta = newTotal - currentLedger.rentCharged` and post `rent_charge` / `rent_credit` atomically (returning updated `ledger`).
   - `addBookingPayment`:
     - Accept `PAYMENT_KINDS` including `deposit_applied` (and reject manual creation of `rent_charge` / `rent_credit` from the public payment endpoint, reserving those for server pricing flows).
     - Call `add_payment_ledger_entry_atomic` RPC for locked validation of `deposit_applied` and `deposit_refund`.
     - Auto-transition `Overdue Payment` → `Ready for Pickup` when `summary.amountDue === 0`.
     - Return `{ payment, summary, bookingStatus }`.
   - `reverseBookingPayment` (`POST /bookings/:id/payments/:paymentId/reverse`):
     - Calls `reverse_payment_ledger_entry_atomic` RPC with optional `reason`.
     - Returns `{ reversal, summary }`.
   - `deleteBookingPayment` (`DELETE /bookings/:id/payments/:paymentId`):
     - Disabled for immutability — returns `405` with a clear message directing callers to `POST /bookings/:id/payments/:paymentId/reverse`.
3. **Update [public.controller.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/controllers/public.controller.ts#L99-L150):**
   - Fetch `payments` for the shared booking token, derive `ledger` via `summarizePayments`, and return `ledger` + safe itemized ledger lines (fees, payments, deposit held/applied/refunded) — no internal `tenant_id`.
4. **Update [analytics.service.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/services/analytics.service.ts) & [analytics.controller.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/controllers/analytics.controller.ts):**
   - **Remove `getRealizedRevenue`** completely.
   - Compute collections strictly from `public.payments` rows where `kind IN ('advance', 'balance', 'deposit_applied')`, bucketed by `paid_at`:
     - `revenueData` / `momRevenueData` (6-month trend)
     - `grossRevenue` / `totalProfit` / `ytdRevenue`
     - `paymentMethodsData` (grouped by `payments.method`; deposit settlements appear as `'Deposit'`)
     - `topYieldingAssetsData` (prorate each booking's `collected` amount across its `booking_assets`)
   - Compute tenant-wide `receivables = sum(amountDue)` and `depositsHeld = sum(depositBalance)` directly from ledger rows and return them in `summary`.
   - Add **`GET /api/analytics/dashboard`** returning:
     - `collections`: `{ today, week, month, year }` (each with `{ current, previous, growth, positive }`) computed strictly from `paid_at`
     - `receivables`: total unpaid balance across all bookings
     - `depositsHeld`: total refundable deposit liability across all bookings
     - `openBalancesCount`: count of bookings with `amountDue > 0`
5. **Update [reminders.controller.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/controllers/reminders.controller.ts#L38-L45):**
   - Remove `total_amount, advance_paid` from the select (unused today, ready for column drop).

---

### Phase 3 — Frontend Types, Mappers & All UI Surfaces

1. **Types & Mappers** ([src/types/index.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/types/index.ts#L146-L173), [src/types/api.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/types/api.ts#L60-L160), [src/api/mappers.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/api/mappers.ts#L89-L137)):
   - Add `'rent_charge' | 'rent_credit' | 'deposit_applied'` to `PaymentLedgerKind`.
   - Update `PaymentLedgerSummary` to include `rentCharged`, `totalCharged`, `paymentsCollected`, `depositApplied`, `collected`, `amountDue`, `overpaid`.
   - Map `b.ledger` onto `Booking.ledger` with a safe fallback helper `getBookingLedger(booking)` for transition safety.
2. **Dashboard** ([Dashboard.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/Dashboard.tsx#L44-L116), [RevenueMetricCard.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/dashboard/RevenueMetricCard.tsx)):
   - Replace client-side `bookings` revenue loop with `useDashboardMetricsQuery()` calling `GET /api/analytics/dashboard`.
   - Label primary card **Collected Revenue** (collections only: payments + deposit applied).
   - Display a **Receivables** summary pill/row right inside or beside the card showing unpaid balances (clickable to `/bookings`), plus a subtle liability line: **`Deposits held (refundable): ₹X`** — strictly excluded from revenue.
3. **Analytics** ([AnalyticsKpiGrid.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/analytics/AnalyticsKpiGrid.tsx)):
   - Reflect **Collected Revenue**, **Receivables**, and a subtle **`Deposits held (refundable): ₹X`** liability line (kept out of revenue/profit figures).
4. **Bookings & Settlement UX:**
   - [Bookings.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/Bookings.tsx#L326-L330) & [L526-L548](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/Bookings.tsx#L526-L548):
     - Operational strip `pendingBalance` sums `b.ledger.amountDue` (not `b.total - b.advancePaid`).
     - Rewrite `handleRecordPayment` to call `bookingsApi.addPayment(booking.id, { kind: 'balance', amount, method })` instead of `PUT /bookings/:id`.
     - Draft edit submits no `advance_paid` / `security_deposit` updates.
   - [BookingCard.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/bookings/BookingCard.tsx#L36):
     - Derive `balanceDue` from `booking.ledger.amountDue` and total charged from `booking.ledger.totalCharged`.
   - [BookingDetailsModal.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/shared/BookingDetailsModal.tsx#L418-L520):
     - Replace the separate `Record Payment` box (which bypassed the ledger) and derive all summary lines from the live `BookingPaymentsLedger` query (`rentCharged`, `lateFees`, `damageFees`, `totalCharged`, `paymentsCollected`, `depositApplied`, `collected`, `amountDue`, `depositBalance`).
     - Invalidate `dashboardMetrics`, `bookings`, and `analyticsAll` after any ledger change so Dashboard/Bookings stay instantly synchronized.
   - [BookingPaymentsLedger.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/shared/BookingPaymentsLedger.tsx):
     - Add badges/styling for `rent_charge`, `rent_credit`, `deposit_applied`, and **Reversal** (`direction === -1`, visually muted/struck-through original entry marked *"Reversed"* with link/tooltip to its reversal reason).
     - Replace the trash/delete button with a **Reverse** button (with a compact inline reason prompt + confirmation) on reversible manual entries; hide it on `rent_charge`, `rent_credit`, reversal rows, and already-reversed rows.
     - Add quick-action button **Apply Deposit to Balance** when `summary.depositBalance > 0 && summary.amountDue > 0`, pre-filling `kind: 'deposit_applied'`, `amount: Math.min(summary.depositBalance, summary.amountDue)`, `method: 'Deposit'`.
     - Update quick summary pills to show: **Amount Due**, **Collected**, **Deposit Refundable** (plus **Late / Damage Fees** and **Deposit Held**).
     - Prevent selecting `rent_charge` / `rent_credit` in the manual add-entry dropdown.
5. **Customers** ([Customers.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/Customers.tsx#L115-L129), [CustomerDetails.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/CustomerDetails.tsx#L130-L148)):
   - Display **Collected** (`sum(b.ledger.collected)`, matching the Dashboard revenue definition) as the headline metric, **Outstanding** (`sum(b.ledger.amountDue)`) right next to it, and **Total Billed** (`sum(b.ledger.totalCharged)`) as a secondary `title` tooltip.
6. **Invoices** ([pdfGenerator.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/lib/pdfGenerator.ts#L188-L225), [PublicInvoicePage.tsx](file:///Users/sadiq/antigravity/Rentive-Rental-Management/src/components/pages/PublicInvoicePage.tsx#L65-L70)):
   - Show itemized **Late Fees**, **Damage Fees**, **Total Charges**, **Payments Collected**, **Deposit Applied**, **Deposit Held**, **Deposit Refunded**, **Deposit Refundable**, and **Balance Due** derived exclusively from `ledger`.
   - When downloading PDF from `BookingDetailsModal` / `Bookings`, fetch fresh ledger summary if not already present.

---

### Phase 4 — Tests & Verification

1. **Backend unit tests ([core.test.ts](file:///Users/sadiq/antigravity/Rentive-Rental-Management/backend/src/__tests__/core.test.ts)):**
   - **Required scenario test:**
     - `rent_charge: 2950`, `deposit_hold: 5000`, `balance` (or `advance`): `1000`, `late_fee: 500`, `damage_fee: 750` → assert `totalCharged === 4200`, `collected === 1000`, `amountDue === 3200`, `depositBalance === 5000`.
     - Add `deposit_applied: 3200` → assert `totalCharged === 4200`, `collected === 4200`, `amountDue === 0`, `depositBalance === 1800`.
   - **Append-only reversal tests:**
     - Reversing a `balance` payment (`direction: -1, reversal_of`) restores `amountDue` and reduces `collected` without deleting history.
     - Reversing a `deposit_applied` restores both `depositBalance` and `amountDue`, and reduces `collected`.
     - Double-reversal and reversing a reversal row are rejected.
     - Reversing a `deposit_hold` when `depositBalance < original.amount` is rejected.
   - Additional edge-case tests:
     - `rent_credit` reducing charge (extension reversal / cancellation).
     - `deposit_refund` reducing `depositBalance` without affecting `collected` or `amountDue`.
     - Revenue aggregation excludes `deposit_hold`, `deposit_refund`, unpaid `rent_charge`, unpaid `late_fee`/`damage_fee`; counts `advance`, `balance`, `deposit_applied` (signed by `direction`) by `paid_at`.
     - Validation helper rejects `deposit_applied > depositBalance`, `deposit_applied > amountDue`, and `deposit_refund > depositBalance`.
     - Floating-point precision test (`0.1 + 0.2 === 0.3`).
2. **Frontend unit tests:**
   - Test `BookingPaymentsLedger` quick actions (including **Apply Deposit to Balance** prefill amount = `min(depositBalance, amountDue)`), **Reverse** action (reason + hiding on system/reversed/reversal rows), and updated summary pills.
   - Run `npm run typecheck:all`, `npm test`, `npm run build`, `cd backend && npm run build && npm test`, and `eslint`.

---

### Phase 5 — Drop Legacy Stored Totals (Contract Migration, Separate Deploy)

Only **after** Phase 1–4 are deployed to Render & Vercel and verified against live data (and zero callers reference the old columns):

- Create `supabase/migrations/20261223_drop_legacy_booking_totals.sql`:
  ```sql
  ALTER TABLE public.bookings
    DROP COLUMN IF EXISTS advance_paid,
    DROP COLUMN IF EXISTS security_deposit,
    DROP COLUMN IF EXISTS total_amount;
  ```
- Keep `subtotal`, `discount`, `tax_amount`, `tax_rate`, `tax_name`, `discount_type`, `discount_value` purely as immutable pricing-breakdown metadata for rendering invoice line items (while **all** balances, totals due, revenue, and receivables come solely from `public.payments`).
- Clean up the deprecated columns from `create_booking_atomic` / `update_booking_atomic`, `database.types.ts`, `ApiBooking`, and `Booking` types.

---

## Locked-In Design Decisions

1. **Legacy `damage_fee` backfill:** Read-only audit query (`supabase/audit/legacy_damage_fees_audit.sql`) — zero automatic `deposit_applied` rows created.
2. **Ledger immutability:** Append-only reversals (`direction = -1`, `reversal_of = original.id`) with unique partial index so each row can be reversed at most once; `DELETE` disabled (`405`) in favor of `POST /bookings/:id/payments/:paymentId/reverse`.
3. **Deposit liability visibility:** Subtle **`Deposits held (refundable): ₹X`** line on both Dashboard and Analytics, strictly excluded from revenue/profit figures.
4. **Customer "Lifetime" metric:** **Collected** (payments + deposit applied) as the headline, **Outstanding** next to it, and **Total Billed** (`rentCharged + extraFees`) as a secondary tooltip.
