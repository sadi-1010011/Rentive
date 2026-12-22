# Payment Ledger Single Source of Truth — Progress Tracker

Tracking checklist derived from [ledger-plan.md](file:///Users/sadiq/antigravity/Rentive-Rental-Management/docs/ledger-plan.md). All items unchecked until implemented and verified.

---

## Ambiguities, Gaps & References to Things That Do Not Exist

*(Listed as found — intentionally not resolved here.)*

1. **Dangling "see Open Questions" reference (Phase 2, item 2):** The plan says `PUT /bookings/:id` should *"return `400` with a clear message pointing to `POST /bookings/:id/payments`, or ignore during a brief transition window — see Open Questions"*, but there is no `Open Questions` section in `docs/ledger-plan.md` (only `Locked-In Design Decisions`).
2. **`rent_credit` vs. `direction` check constraint (Ledger Accounting Model / Phase 1, item 1):** The formula states `rentCharged = sum(rent_charge) - sum(rent_credit) // using signedAmount`, and the DB check constraint enforces `(direction = -1 AND reversal_of IS NOT NULL) OR (direction = 1 AND reversal_of IS NULL)`. The plan does not explicitly clarify that a normal `rent_credit` row uses `direction = 1` with `reversal_of = NULL` and is negated by `kind` (while a reversal of a `rent_credit` would have `direction = -1`).
3. **Collected Revenue formula omits `direction` (Ledger Accounting Model → Lifecycle Rules):** The rule says `sum(amount)` where `kind IN ('advance', 'balance', 'deposit_applied')` and `paid_at` is inside the window, omitting `* direction` — even though the reversal rule and Phase 4 specify that reversals reduce collected revenue on the reversal's `paid_at` date and are *"signed by `direction`"*.
4. **Missing references to files, directories, routes, hooks, helpers, views, and RPCs that do not exist yet:**
   - `supabase/audit/legacy_damage_fees_audit.sql` (the `supabase/audit/` directory does not exist).
   - `public.booking_ledger_summary` view.
   - `add_payment_ledger_entry_atomic` and `reverse_payment_ledger_entry_atomic` RPCs.
   - `attachLedgersToBookings` and `isRevenueCollectionKind` helpers.
   - `POST /api/bookings/:id/payments/:paymentId/reverse` route (`booking.routes.ts` currently only has `GET/POST/DELETE` on `/:id/payments`).
   - `GET /api/analytics/dashboard` endpoint (`analytics.routes.ts` currently only mounts `GET /`).
   - `useDashboardMetricsQuery()` hook in `src/hooks/queries/`.
   - `getBookingLedger(booking)` helper.
   - The *"Validation helper"* referenced in Phase 4 item 1 (rejecting `deposit_applied > depositBalance`, `deposit_applied > amountDue`, and `deposit_refund > depositBalance`) does not exist yet.
5. **RPC signature changes & overloads (Phase 1, item 4):** `create_booking_atomic` currently takes 2 arguments `(p_booking, p_asset_ids)` and `update_booking_atomic` takes 5 arguments `(p_booking_id, p_tenant_id, p_updates, p_replace_assets, p_asset_ids)`. The plan does not specify exact new parameter names/types/JSON shapes, whether to `DROP` old overloads, or whether `isRpcMissingError` fallbacks in `booking.controller.ts` should be updated or removed.
6. **Legacy backfill gap when a booking has both partial `payments` rows and unlogged `advance_paid` (Phase 1, item 5):** The backfill inserts `advance` only when *"no existing `advance`/`balance` rows"* exist for the booking. If a booking already has a `balance` row (e.g. from the ledger modal) plus an unlogged payment written via the old `PUT /bookings/:id` bug, the `NOT EXISTS` check will skip the missing difference.
7. **Database-level immutability vs. account deletion (Phase 1 & Phase 2):** The plan states every ledger row is immutable and disables `DELETE /bookings/:id/payments/:paymentId` (`405`), but does not specify whether a Postgres `BEFORE UPDATE OR DELETE` trigger is expected (note `backend/src/controllers/auth.controller.ts:158` runs `adminSupabase.from('payments').delete().in('booking_id', bookingIds)` during account deletion, and `payments.booking_id` uses `ON DELETE CASCADE`).
8. **Optional vs. required reversal reason (Phase 1 item 4 vs. Phase 2 item 2):** Phase 1 says *"a reason `note`"*; Phase 2 says *"optional `reason`"*. Default note text (if omitted) is not specified.
9. **Reversal side effects on booking status & downstream settlements (Lifecycle Rules / Phase 2):** The plan specifies guards for reversing `deposit_hold`, but does not specify whether reversing a payment (`advance`/`balance`/`deposit_applied`) should revert booking status (e.g., if `Overdue Payment` had been auto-transitioned to `Ready for Pickup`), nor what happens when reversing a `late_fee`/`damage_fee` that was already settled by a `deposit_applied` row.
10. **Timezone & period window definitions for `GET /api/analytics/dashboard` (Phase 2, item 4):** Does not specify whether `today`/`week`/`month`/`year` boundaries use tenant `profiles.timezone`, browser timezone, or server UTC, nor whether `week`/`month`/`year` are rolling (`now - 7d`, `now - 1m`, `now - 1y`, matching current `Dashboard.tsx`) or calendar-aligned.
11. **Negative buckets in Analytics charts (Phase 2, item 4):** Does not specify how `paymentMethodsData`, `topYieldingAssetsData`, or `revenueData` handle net-negative totals when a reversal falls in a period without its original payment.
12. **Draft booking edits & initial payments (Phase 2 item 2 & Phase 3 item 4):** `Bookings.tsx` currently reuses `CreateBookingPayload` (including `advance_paid` and `security_deposit`) when editing a Draft. The plan does not specify whether `Draft` bookings may accept `advance`/`deposit_hold` entries, nor whether the wizard should hide/disable those inputs when editing a draft.
13. **Cancelled bookings in Customer Lifetime stats (Phase 3, item 5):** Current `Customers.tsx` and `CustomerDetails.tsx` skip `status === 'Cancelled' || status === 'Draft'`. The plan does not clarify whether cancelled bookings with retained payments (`collected > 0`) or unrefunded fees (`amountDue > 0`) should now be included in customer **Collected** / **Outstanding**.
14. **Field naming & UI details (Phase 3):**
    - `depositBalance` vs. `depositRefundable` are used interchangeably in the plan text.
    - `BookingDetailsModal.tsx` currently receives an `onRecordPayment` prop from both `Bookings.tsx` and `Dashboard.tsx`; the plan does not state whether to remove the prop.
    - Does not specify what `BookingDetailsModal.tsx` renders for ledger lines while `BookingPaymentsLedger` is still loading.
    - Does not specify whether `PublicInvoicePage.tsx` should show reversal pairs or only net ledger lines/summary to customers.
    - Does not specify whether `downloadInvoice` in `src/lib/pdfGenerator.ts` changes signature to accept `ledger` / `payments`.
    - Does not mention whether `src/lib/domain/analyticsExport.ts` CSV export should also include `Receivables` and `Deposits Held (Refundable)`.

---

## Ledger Accounting Model

### Formulas (computed in integer paise/cents, returned rounded to 2 decimals)

- [x] `signedAmount = round(amount * 100) * direction` (with `amount > 0` and `direction IN (1, -1)`)
- [x] `rentCharged = sum(rent_charge) - sum(rent_credit)` (using `signedAmount`)
- [x] `lateFees = sum(late_fee)`
- [x] `damageFees = sum(damage_fee)`
- [x] `extraFees = lateFees + damageFees`
- [x] `totalCharged = rentCharged + extraFees`
- [x] `paymentsCollected = sum(advance) + sum(balance)`
- [x] `depositApplied = sum(deposit_applied)`
- [x] `collected = paymentsCollected + depositApplied`
- [x] `amountDue = max(0, totalCharged - collected)`
- [x] `overpaid = max(0, collected - totalCharged)`
- [x] `depositHeld = sum(deposit_hold)`
- [x] `depositRefunded = sum(deposit_refund)`
- [x] `depositBalance = max(0, depositHeld - depositRefunded - depositApplied)` (`depositRefundable`)
- [x] No double-charging invariant: `damage_fee` and `late_fee` only increase `totalCharged` / `amountDue` and never automatically reduce `depositRefundable`

### Lifecycle Rules

- [x] Draft bookings: do not write a `rent_charge` while `status = 'Draft'`; exclude quotes from receivables until confirmed
- [x] Draft → Confirmed: write a `rent_charge` row for the server-calculated authoritative amount
- [x] Extend booking / Pricing edit on confirmed booking: compute `delta = newAuthoritativeRentTotal - currentRentCharged`; insert `rent_charge` (`amount: delta`) if `delta > 0`, or `rent_credit` (`amount: abs(delta)`) if `delta < 0`
- [x] Cancellation: if `currentRentCharged > 0`, insert a `rent_credit` row for `currentRentCharged` (`note: 'Booking cancelled — rental charge reversed'`), leaving existing payments/deposits intact
- [x] Append-only reversals (no hard deletes): reversing an entry inserts a new row with `kind = original.kind`, `amount = original.amount`, `method = original.method`, `direction = -1`, `reversal_of = original.id`, `paid_at = now()`, and a reason `note`
- [x] Reversal DB constraints: `UNIQUE` partial index on `reversal_of` (at most one reversal per entry) and `CHECK` constraint linking `direction = -1` ↔ `reversal_of IS NOT NULL` (reversals cannot themselves be reversed)
- [x] System rows (`rent_charge` / `rent_credit`) cannot be manually reversed from the UI
- [x] Reversing a `deposit_hold` requires `depositBalance >= original.amount`
- [x] Reversing an `advance` / `balance` / `deposit_applied` reduces collected revenue on the reversal's `paid_at` date and restores `amountDue` (and `depositBalance` for `deposit_applied`)
- [x] Collected Revenue for any time window = `sum(amount * direction)` where `kind IN ('advance', 'balance', 'deposit_applied')` and `paid_at` is inside the window *(implemented & tested with `* direction`)*
- [x] Receivables = `sum(amountDue)` across all tenant bookings with `amountDue > 0`
- [x] Deposit Liability = `sum(depositBalance)` across all tenant bookings (displayed separately from revenue)

---

## Phase 1 — Database Schema, Atomic RPCs & Backfill (Expand)

Migration file: `supabase/migrations/20261222_ledger_single_source_of_truth.sql`

- [x] **1. Extend `public.payments` schema** (inside `DO $$` blocks):
  - [x] Expand `kind` check constraint to allow `'rent_charge'`, `'rent_credit'`, `'advance'`, `'balance'`, `'deposit_hold'`, `'deposit_refund'`, `'deposit_applied'`, `'damage_fee'`, `'late_fee'`
  - [x] Add `direction smallint NOT NULL DEFAULT 1` and `reversal_of uuid NULL REFERENCES public.payments(id) ON DELETE RESTRICT`
  - [x] Add `CHECK: direction IN (1, -1)`
  - [x] Add `CHECK: (direction = -1 AND reversal_of IS NOT NULL) OR (direction = 1 AND reversal_of IS NULL)`
  - [x] Add unique partial index `idx_payments_reversal_of_unique` on `(reversal_of) WHERE reversal_of IS NOT NULL`
- [x] **2. Add composite index** `idx_payments_tenant_kind_paid_at` on `public.payments (tenant_id, kind, paid_at DESC)`
- [x] **3. Create `security_invoker = true` summary view** `public.booking_ledger_summary` aggregating `public.payments` per `(tenant_id, booking_id)` using `amount * direction` and the exact formulas
- [x] **4. Add atomic Postgres RPCs** (`security invoker`, `set search_path = ''`, granted only to `service_role`):
  - [x] `add_payment_ledger_entry_atomic(p_tenant_id, p_booking_id, p_amount, p_kind, p_method, p_note, p_paid_at)` locking parent booking `FOR UPDATE` and validating `deposit_applied` (`<= depositBalance` and `<= amountDue`) and `deposit_refund` (`<= depositBalance`)
  - [x] `reverse_payment_ledger_entry_atomic(p_tenant_id, p_booking_id, p_payment_id, p_reason)` locking parent booking `FOR UPDATE`, validating target row exists, `direction = 1`, not already reversed, not `rent_charge`/`rent_credit`, and `depositBalance >= original.amount` for `deposit_hold`, then inserting `direction = -1` row
  - [x] Update `create_booking_atomic(p_booking, p_asset_ids, p_initial_ledger)` so booking row, `booking_assets`, `rent_charge` (if non-`Draft` & `> 0`), `advance` (if `> 0`), and `deposit_hold` (if `> 0`) commit or roll back atomically
  - [x] Update `update_booking_atomic(...)` to accept optional ledger delta row(s) (`rent_charge` / `rent_credit` on draft confirmation, extension, pricing edit, or cancellation) in the same transaction
- [x] **5. Idempotent historical backfill + read-only `damage_fee` audit query:**
  - [x] Backfill `rent_charge` for every non-`Draft`, non-`Cancelled` booking with `COALESCE(total_amount, 0) > 0` and no existing `rent_charge`/`rent_credit` rows
  - [x] Backfill `advance` for every booking with `COALESCE(advance_paid, 0) > 0` and no existing `advance`/`balance` rows
  - [x] Backfill `deposit_hold` for every booking with `COALESCE(security_deposit, 0) > 0` and no existing `deposit_hold` rows
  - [x] Ship read-only audit query `supabase/audit/legacy_damage_fees_audit.sql` listing bookings with legacy `damage_fee` rows alongside `deposit_held`, `deposit_refunded`, `amount_due`, and booking status (no auto-mutation)
- [x] **6. Update `backend/src/types/database.types.ts`** with the new columns, view, and RPC signatures

---

## Phase 2 — Backend Ledger Service, Controllers & Dashboard Metrics

- [x] **1. Create shared ledger summary module / expand `summarizePayments` in `backend/src/services/booking.service.ts`:**
  - [x] Convert amounts to integer paise (`Math.round(num * 100)`) internally to prevent floating-point drift
  - [x] Return full `PaymentSummary` (`rentCharged`, `lateFees`, `damageFees`, `extraFees`, `totalCharged`, `paymentsCollected`, `depositApplied`, `collected`, `amountDue`, `overpaid`, `depositHeld`, `depositRefunded`, `depositBalance`)
  - [x] Export `isRevenueCollectionKind(kind)` (`'advance' | 'balance' | 'deposit_applied'`)
  - [x] Add `attachLedgersToBookings(supabase, tenantId, bookings)` batching ledger reads in one query (no N+1)
- [x] **2. Refactor `backend/src/controllers/booking.controller.ts`:**
  - [x] Delete `syncAdvancePaidFromLedger` completely
  - [x] `getBookings` & `getBookingById`: attach derived `ledger` from `public.payments`
  - [x] `createBooking`: insert booking + `booking_assets` + initial `rent_charge` / `advance` / `deposit_hold` rows atomically via RPC
  - [x] `updateBooking`: stop accepting `advance_paid` and `security_deposit` mutations on `PUT /bookings/:id`; post `rent_charge` on `Draft → Confirmed`; post `rent_charge`/`rent_credit` delta on pricing change for confirmed bookings; post `rent_credit` for remaining `rentCharged` on transition to `Cancelled`
  - [x] `extendBooking`: compute `delta = newTotal - currentLedger.rentCharged` and post `rent_charge` / `rent_credit` atomically, returning updated `ledger`
  - [x] `addBookingPayment`: accept `PAYMENT_KINDS` including `deposit_applied`; reject manual `rent_charge` / `rent_credit`; call `add_payment_ledger_entry_atomic` RPC; auto-transition `Overdue Payment` → `Ready for Pickup` when `summary.amountDue === 0`; return `{ payment, summary, bookingStatus }`
  - [x] `reverseBookingPayment` (`POST /bookings/:id/payments/:paymentId/reverse`): call `reverse_payment_ledger_entry_atomic` RPC with optional `reason`; return `{ reversal, summary, balanceAfterReversal }` (no auto status change)
  - [x] `deleteBookingPayment` (`DELETE /bookings/:id/payments/:paymentId`): disable for immutability and return `405` pointing to `POST /bookings/:id/payments/:paymentId/reverse`
- [x] **3. Update `backend/src/controllers/public.controller.ts`:**
  - [x] Fetch `payments` for the shared booking token, derive `ledger` via `summarizePayments`, and return `ledger` + safe itemized ledger lines (no internal `tenant_id`)
- [x] **4. Update `backend/src/services/analytics.service.ts` & `backend/src/controllers/analytics.controller.ts`:**
  - [x] Remove `getRealizedRevenue` completely
  - [x] Compute `revenueData` / `momRevenueData` (6-month trend) strictly from `public.payments` (`advance`, `balance`, `deposit_applied`) bucketed by `paid_at`
  - [x] Compute `grossRevenue` / `totalProfit` / `ytdRevenue` strictly from `public.payments` (`advance`, `balance`, `deposit_applied`) bucketed by `paid_at`
  - [x] Compute `paymentMethodsData` grouped by `payments.method` (deposit settlements appear as `'Deposit'`)
  - [x] Compute `topYieldingAssetsData` by prorating each booking's `collected` amount across its `booking_assets`
  - [x] Compute tenant-wide `receivables = sum(amountDue)` and `depositsHeld = sum(depositBalance)` directly from ledger rows and return them in `summary`
  - [x] Add `GET /api/analytics/dashboard` returning `collections` (`today`, `week`, `month`, `year`, each with `{ current, previous, growth, positive }`), `receivables`, `depositsHeld`, and `openBalancesCount`
- [x] **5. Update `backend/src/controllers/reminders.controller.ts`:**
  - [x] Remove `total_amount, advance_paid` from the bookings select (and compute reminder amounts from `ledger.amountDue`)

---

## Phase 3 — Frontend Types, Mappers & All UI Surfaces

- [x] **1. Types & Mappers (`src/types/index.ts`, `src/types/api.ts`, `src/api/mappers.ts`):**
  - [x] Add `'rent_charge' | 'rent_credit' | 'deposit_applied'` to `PaymentLedgerKind`
  - [x] Update `PaymentLedgerSummary` to include `rentCharged`, `totalCharged`, `paymentsCollected`, `depositApplied`, `collected`, `amountDue`, `overpaid`
  - [x] Map `b.ledger` onto `Booking.ledger` with a safe fallback helper `getBookingLedger(booking)` for transition safety
- [x] **2. Dashboard (`src/components/Dashboard.tsx`, `src/components/dashboard/RevenueMetricCard.tsx`):**
  - [x] Replace client-side `bookings` revenue loop with `useDashboardMetricsQuery()` calling `GET /api/analytics/dashboard`
  - [x] Label primary card **Collected Revenue** (collections only: payments + deposit applied)
  - [x] Display **Receivables** summary pill/row (clickable to `/bookings`) and subtle **`Deposits held (refundable): ₹X`** line strictly excluded from revenue
- [x] **3. Analytics (`src/components/analytics/AnalyticsKpiGrid.tsx`):**
  - [x] Reflect **Collected Revenue**, **Receivables**, and subtle **`Deposits held (refundable): ₹X`** liability line (kept out of revenue/profit figures)
- [x] **4. Bookings & Settlement UX:**
  - [x] `src/components/Bookings.tsx`: operational strip `pendingBalance` sums `b.ledger.amountDue`
  - [x] `src/components/Bookings.tsx`: rewrite `handleRecordPayment` to call `bookingsApi.addPayment(booking.id, { kind: 'balance', amount, method })` instead of `PUT /bookings/:id`
  - [x] `src/components/Bookings.tsx`: draft edit submits no `advance_paid` / `security_deposit` updates
  - [x] `src/components/bookings/BookingCard.tsx`: derive `balanceDue` from `booking.ledger.amountDue` and total charged from `booking.ledger.totalCharged`
  - [x] `src/components/shared/BookingDetailsModal.tsx`: replace separate `Record Payment` box and derive all summary lines from the live `BookingPaymentsLedger` query
  - [x] `src/components/shared/BookingDetailsModal.tsx`: invalidate `dashboardMetrics`, `bookings`, and `analyticsAll` after any ledger change
  - [x] `src/components/shared/BookingPaymentsLedger.tsx`: add badges/styling for `rent_charge`, `rent_credit`, `deposit_applied`, and **Reversal** (`direction === -1`, original entry muted/struck-through marked *"Reversed"* with reason tooltip)
  - [x] `src/components/shared/BookingPaymentsLedger.tsx`: replace delete button with **Reverse** button (inline reason prompt + confirmation); hide on `rent_charge`, `rent_credit`, reversal rows, and already-reversed rows
  - [x] `src/components/shared/BookingPaymentsLedger.tsx`: add **Apply Deposit to Balance** quick action when `summary.depositBalance > 0 && summary.amountDue > 0`, pre-filling `kind: 'deposit_applied'`, `amount: Math.min(summary.depositBalance, summary.amountDue)`, `method: 'Deposit'`
  - [x] `src/components/shared/BookingPaymentsLedger.tsx`: update summary pills to show **Amount Due**, **Collected**, **Deposit Refundable** (plus **Late / Damage Fees** and **Deposit Held**)
  - [x] `src/components/shared/BookingPaymentsLedger.tsx`: prevent selecting `rent_charge` / `rent_credit` in the manual add-entry dropdown
- [x] **5. Customers (`src/components/Customers.tsx`, `src/components/CustomerDetails.tsx`):**
  - [x] Display **Collected** (`sum(b.ledger.collected)`) as headline, **Outstanding** (`sum(b.ledger.amountDue)`) next to it, and **Total Billed** (`sum(b.ledger.totalCharged)`) as a secondary `title` tooltip
- [x] **6. Invoices (`src/lib/pdfGenerator.ts`, `src/components/pages/PublicInvoicePage.tsx`):**
  - [x] Show itemized **Late Fees**, **Damage Fees**, **Total Charges**, **Payments Collected**, **Deposit Applied**, **Deposit Held**, **Deposit Refunded**, **Deposit Refundable**, and **Balance Due** derived exclusively from `ledger`
  - [x] Fetch fresh ledger summary when downloading PDF from `BookingDetailsModal` / `Bookings` if not already present

---

## Phase 4 — Tests & Verification

- [x] **1. Backend unit tests (`backend/src/__tests__/core.test.ts`):**
  - [x] Required scenario test: `rent_charge: 2950`, `deposit_hold: 5000`, `balance`/`advance`: `1000`, `late_fee: 500`, `damage_fee: 750` → `totalCharged === 4200`, `collected === 1000`, `amountDue === 3200`, `depositBalance === 5000`
  - [x] Required scenario step 2: add `deposit_applied: 3200` → `totalCharged === 4200`, `collected === 4200`, `amountDue === 0`, `depositBalance === 1800`
  - [x] Reversing a `balance` payment (`direction: -1, reversal_of`) restores `amountDue` and reduces `collected` without deleting history
  - [x] Reversing a `deposit_applied` restores both `depositBalance` and `amountDue`, and reduces `collected`
  - [x] Double-reversal and reversing a reversal row are rejected
  - [x] Reversing a `deposit_hold` when `depositBalance < original.amount` is rejected
  - [x] `rent_credit` reduces charge (extension reversal / cancellation)
  - [x] `deposit_refund` reduces `depositBalance` without affecting `collected` or `amountDue`
  - [x] Revenue aggregation excludes `deposit_hold`, `deposit_refund`, unpaid `rent_charge`, unpaid `late_fee`/`damage_fee`; counts `advance`, `balance`, `deposit_applied` (signed by `direction`) by `paid_at`
  - [x] Validation helper rejects `deposit_applied > depositBalance`, `deposit_applied > amountDue`, and `deposit_refund > depositBalance`
  - [x] Floating-point precision test (`0.1 + 0.2 === 0.3`)
- [x] **2. Frontend unit tests & verification:**
  - [x] Test `BookingPaymentsLedger` quick actions (including **Apply Deposit to Balance** prefill amount = `min(depositBalance, amountDue)`), **Reverse** action (reason + hiding on system/reversed/reversal rows), and updated summary pills
  - [x] Run `npm run typecheck:all`
  - [x] Run `npm test`
  - [x] Run `npm run build`
  - [x] Run `cd backend && npm run build && npm test`
  - [x] Run `eslint`
