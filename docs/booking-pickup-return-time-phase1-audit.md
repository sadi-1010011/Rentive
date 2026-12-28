# Phase 1 Audit & Plan — Pickup & Return Time on Rentive Bookings

> **Status:** Awaiting owner approval before Phase 2 (migration & code changes).  
> **Scope of Phase 1:** Read-only audit and implementation plan only. No code, tests, or database records have been modified.

---

## 1. Current Schema, Types & Timezone Handling

### Database Schema (`public.bookings`, `public.profiles`, `public.maintenance_logs`)
- **Booking columns are already `timestamptz`:** Every RPC since [`supabase/migrations/20261221_phase_a_core_integrity.sql`](../supabase/migrations/20261221_phase_a_core_integrity.sql) casts `start_date` and `end_date` to `timestamptz`. There are no `pickup_at` / `return_at` columns yet.
- **Actual handover/return timestamps already exist:** `actual_handover_at timestamptz NULL` and `actual_return_at timestamptz NULL` were added in [`supabase/migrations/20261224_handover_return_timestamps.sql`](../supabase/migrations/20261224_handover_return_timestamps.sql).
- **Latest atomic RPCs:** `create_booking_atomic` and `update_booking_atomic` live in [`supabase/migrations/20261229_gst_snapshot_immutable.sql`](../supabase/migrations/20261229_gst_snapshot_immutable.sql). Note that the RPC asset-status clause still uses DB-session `date_trunc('day', now()) + interval '1 day' - interval '1 millisecond'` (UTC on Supabase, not shop timezone).
- **Indexes:** `idx_bookings_tenant_start_end (tenant_id, start_date, end_date)` in [`supabase/migrations/20261221_phase_a_core_integrity.sql`](../supabase/migrations/20261221_phase_a_core_integrity.sql).
- **Maintenance logs:** `maintenance_logs` only has a single `date` column (no start/end timestamp range) — see [`backend/src/types/database.types.ts`](../backend/src/types/database.types.ts).
- **Ledger summary view:** `booking_ledger_summary` does not depend on booking dates; it aggregates payment rows only.

### Timezone Handling (Critical Finding)
- `profiles.timezone` stores **legacy abbreviations** (`'IST'`, `'GMT'`, `'GST'`, `'SGT'`, `'EST'`, `'PST'`), not IANA identifiers like `'Asia/Kolkata'` — see `TIMEZONE_OPTIONS` in [`src/constants/index.ts`](../src/constants/index.ts).
- **`profiles.timezone` is never read by any date, pricing, availability, late-fee, reminder, or formatting logic** on either backend or frontend. It is only persisted and displayed in Settings/Profile.
- **Browser / server timezone leaks everywhere:**
  - Frontend wizard sends `toSafeDateISO(date)` = `YYYY-MM-DDT12:00:00.000Z` (**12:00 PM UTC = 5:30 PM IST**) in [`src/lib/utils.ts`](../src/lib/utils.ts).
  - `formatDate`, `formatDateTime`, `parseLocalDate`, `toLocalDateKey`, `getScheduledReturnAt`, and `calculateLateFee` all rely on JS runtime local timezone (`getFullYear()`, `getHours()`, `new Date(y, m, d, h, min)`).
  - Backend `getEndOfToday()` in [`backend/src/utils/validation.ts`](../backend/src/utils/validation.ts) and [`backend/src/controllers/reminders.controller.ts`](../backend/src/controllers/reminders.controller.ts) use server-local time (UTC in production).
  - [`backend/src/services/demo.service.ts`](../backend/src/services/demo.service.ts) builds timestamps using `localDateTime()` (server-local `10:00` → `12:00`) and seeds `timezone: 'IST'`.

### Types & Mappers
- DB types: [`backend/src/types/database.types.ts`](../backend/src/types/database.types.ts) (`bookings`, `profiles`, `maintenance_logs`).
- Frontend types: [`src/types/index.ts`](../src/types/index.ts) (`Booking`), [`src/types/api.ts`](../src/types/api.ts) (`ApiBooking`, `CreateBookingPayload`, `UpdateBookingPayload`, `ReturnBookingPayload`, `ExtendBookingResponse`).
- API mapper: [`src/api/mappers.ts`](../src/api/mappers.ts) maps `start_date`/`end_date` to date-only strings via `formatDate()`.

---

## 2. Complete Inventory of Affected Flows (330+ date references)

| Area | Files | Current Behaviour / Gap |
|---|---|---|
| **Storage & RPCs** | [`20261229_gst_snapshot_immutable.sql`](../supabase/migrations/20261229_gst_snapshot_immutable.sql), [`database.types.ts`](../backend/src/types/database.types.ts) | `start_date`/`end_date` (`timestamptz`) only; no `pickup_at`/`return_at` or `booking_timezone` snapshot. |
| **Server Validation** | [`validation.ts`](../backend/src/utils/validation.ts), [`booking.controller.ts`](../backend/src/controllers/booking.controller.ts) | `parseValidDateRange` allows `start === end` (rejects only `start > end`); does not require timezone offset or reject invalid/ambiguous TZ; `updateBooking` doesn't validate `actual_return_at`/`actual_handover_at` against shop TZ. |
| **Pricing (days)** | [`booking.service.ts`](../backend/src/services/booking.service.ts), [`bookingPricing.ts`](../src/lib/domain/bookingPricing.ts), [`utils.ts`](../src/lib/utils.ts) | Uses **inclusive calendar days** (`diffDays + 1`), ignoring time and 1-hour grace. Does not return `durationMinutes`/`durationHours`/`graceApplied`. |
| **Availability & Conflicts** | [`booking.service.ts`](../backend/src/services/booking.service.ts), [`bookingAvailability.ts`](../src/lib/domain/bookingAvailability.ts), [`Inventory.tsx`](../src/components/Inventory.tsx), [`assetReconciliation.ts`](../src/lib/domain/assetReconciliation.ts) | **Backend:** uses inclusive `bStart <= reqEnd && bEnd >= reqStart` (blocks back-to-back where `prev return == next pickup`); only checks `asset.status === 'Maintenance'` (no `maintenance_logs` date-range check); error says only `"Booking conflict: {names} already booked for the selected dates."` (no booking ID, customer name, or exact times). **Frontend:** compares date-only `YYYY-MM-DD` keys (`bStartKey <= endKey && bEndKey >= startKey`), blocking same-day non-overlapping bookings. **No turnaround buffer exists anywhere.** |
| **Wizard & Date Picker** | [`Bookings.tsx`](../src/components/Bookings.tsx), [`DateRangePickerModal.tsx`](../src/components/bookings/DateRangePickerModal.tsx), [`ItemsStep.tsx`](../src/components/bookings/BookingWizard/ItemsStep.tsx), [`DetailsStep.tsx`](../src/components/bookings/BookingWizard/DetailsStep.tsx), [`ReviewStep.tsx`](../src/components/bookings/BookingWizard/ReviewStep.tsx) | Date-only selection; default is today → today+3; no time inputs or quick presets (`+4h`, `+12h`, `+1 day`, `+2 days`, `custom`); `ReviewStep` hardcodes `10:00 AM` / `12:00 PM`; `isBackdatedStart` only checks calendar date `< todayKey` (misses earlier-today past pickup times); `BookingSuccessView` omits pickup/return date-time. |
| **Display (Cards / Detail / Lists)** | [`BookingCard.tsx`](../src/components/bookings/BookingCard.tsx), [`BookingDetailsModal.tsx`](../src/components/shared/BookingDetailsModal.tsx), [`CustomerDetails.tsx`](../src/components/CustomerDetails.tsx), [`AssetHistoryTab.tsx`](../src/components/inventory/AssetDetails/AssetHistoryTab.tsx), [`AvailabilityModal.tsx`](../src/components/inventory/AssetDetails/AvailabilityModal.tsx), [`AssetDeleteDialog.tsx`](../src/components/inventory/AssetDeleteDialog.tsx), [`AssetDetails.tsx`](../src/components/AssetDetails.tsx), [`AssetAvailabilityCalendar.tsx`](../src/components/inventory/AssetDetails/AssetAvailabilityCalendar.tsx) | All display date-only `startDate – endDate`. `BookingDetailsModal` formats `actualHandoverAt`/`actualReturnAt` in browser locale (`toLocaleString('en-IN')`) without shop TZ or `IST` label. `AssetAvailabilityCalendar` checks date-only keys (and only skips `Completed`, not `Cancelled`/`Draft`). |
| **Calendar & Dashboard Agenda** | [`agenda.ts`](../src/lib/domain/agenda.ts), [`CalendarView.tsx`](../src/components/CalendarView.tsx), [`TodayAgendaList.tsx`](../src/components/dashboard/TodayAgendaList.tsx), [`Bookings.tsx`](../src/components/Bookings.tsx) | Hardcodes `'10:00 AM'` for handover and `'12:00 PM'` for return. **Bug:** `buildTodayAgendaItems` filters `endKey === todayKey && startKey !== todayKey`, hiding same-day returns from Today's Agenda. Operational strip overdue count checks `eKey < todayKey` instead of `now > return_at + 60m`. |
| **Handover / Return / Late Fee / Overdue** | [`lateFee.service.ts`](../backend/src/services/lateFee.service.ts), [`src/lib/domain/lateFee.ts`](../src/lib/domain/lateFee.ts), [`HandoverConfirmDialog.tsx`](../src/components/shared/HandoverConfirmDialog.tsx), [`ReturnBookingModal.tsx`](../src/components/shared/ReturnBookingModal.tsx), [`booking.controller.ts`](../backend/src/controllers/booking.controller.ts) | **Key bug:** `getScheduledReturnAt()` **discards the stored time** and forces `12:00 PM` browser-local on that date. `calculateLateFee()` and `isBookingOverdueReturn()` must use the exact stored `return_at` timestamp (preserving existing formula: `dailyRateSum / 24 × ceil(billableLateHours)` rounded to ₹1, 60-min grace, no ₹0 ledger row on waive). Note also: `returnBooking` currently trusts client-sent `late_fee_amount` without recomputing/verifying server-side. `HandoverConfirmDialog` uses `<input type="datetime-local">` in browser timezone. |
| **Extension & Editing** | [`booking.controller.ts`](../backend/src/controllers/booking.controller.ts), [`BookingExtendPanel.tsx`](../src/components/shared/BookingExtendPanel.tsx), [`src/api/index.ts`](../src/api/index.ts) | `BookingExtendPanel` uses `<input type="date">` (loses time, can't extend same-day by hours, doesn't preview price delta before confirming). Server `extendBooking` computes `addedDays` from calendar-day diff instead of exact duration/billable days delta. Editing times in `updateBooking` silently reprices and posts ledger delta with no preview endpoint/UX. |
| **Invoicing (Public + PDF)** | [`public.controller.ts`](../backend/src/controllers/public.controller.ts), [`PublicInvoicePage.tsx`](../src/components/pages/PublicInvoicePage.tsx), [`pdfGenerator.ts`](../src/lib/pdfGenerator.ts) | `public.controller.ts` does not return `timezone`, `actual_handover_at`, or `actual_return_at`. Both Public Invoice and PDF (vector jsPDF + HTML fallback) show date-only `start_date`/`end_date` and recompute `days` with `getInclusiveRentalDays()`. |
| **Export (CSV / JSON)** | [`auth.controller.ts`](../backend/src/controllers/auth.controller.ts), [`export.service.ts`](../backend/src/services/export.service.ts) | Exports raw `start_date`, `end_date`, `actual_handover_at`, `actual_return_at` ISO strings without `pickup_at`, `return_at`, shop timezone, or formatted local date-time columns. |
| **Reminders & WhatsApp Copy** | [`reminders.controller.ts`](../backend/src/controllers/reminders.controller.ts), [`booking.controller.ts`](../backend/src/controllers/booking.controller.ts), [`BookingCard.tsx`](../src/components/bookings/BookingCard.tsx), [`BookingDetailsModal.tsx`](../src/components/shared/BookingDetailsModal.tsx), [`BookingSuccessView.tsx`](../src/components/bookings/BookingSuccessView.tsx) | Reminders evaluate "today" in server UTC instead of each tenant's shop timezone; notifications use `formatDate()`. WhatsApp copy in `BookingCard` & `BookingDetailsModal` uses date-only `startDate - endDate`; `BookingSuccessView` omits rental period entirely. |
| **Analytics** | [`analytics.service.ts`](../backend/src/services/analytics.service.ts) | Computes `avgRentalTerm` via raw `(end - start) / 86400000` with `Math.max(1, ...)`. Will automatically reflect exact timestamps, with a `1.0` day floor for same-day bookings. |
| **Asset Status Sync** | [`assetStatus.service.ts`](../backend/src/services/assetStatus.service.ts), [`booking.service.ts`](../backend/src/services/booking.service.ts) | Uses `getEndOfToday()` in server local TZ instead of shop timezone end-of-day. |
| **Demo Seed** | [`demo.service.ts`](../backend/src/services/demo.service.ts) | Uses server-local `10:00` / `12:00` and `timezone: 'IST'`; must be updated to explicit shop-timezone (`Asia/Kolkata`) realistic times + `pickup_at`/`return_at` while keeping totals/GST/ledger unchanged and demo strictly read-only. |

---

## 3. Existing Pricing vs. New Rule (Critical Migration Risk)

| Booking Example | Current (`inclusive days`) | New (`max(1, ceil((duration_hours - 1)/24))`) |
|---|---|---|
| Same-day `10:00 AM → 6:00 PM` (8h) | 1 day | **1 day** |
| `10:00 AM Day 1 → 11:00 AM Day 2` (25h) | 2 days | **1 day (with grace)** |
| `10:00 AM Day 1 → 11:01 AM Day 2` (25h 1m) | 2 days | **2 days** |
| Old migrated `Dec 18 → Dec 20` (`12:00 PM → 12:00 PM`, 48h) | **3 days** | **2 days** |

### Risks & Mitigations
- **Risk:** Migrated multi-day bookings would compute **1 fewer billable day** under the new formula if ever repriced or if PDF/invoice line-item `rate × days` is recomputed live from timestamps.
- **Mitigation:**
  1. **Never reprice migrated bookings** during migration — `subtotal`, `discount`, `tax_amount`, `tax_rate`, `tax_type`, `total_amount`, all `payments` ledger rows, and invoice snapshots stay byte-for-byte unchanged.
  2. Persist `is_legacy_migrated` and `pricing_days_snapshot` so old invoices keep `unit_rate × days = subtotal` internally consistent without touching totals or ledger rows.
  3. Compute billable days using **integer minutes/milliseconds** (`durationMinutes <= 60 ? 1 : Math.max(1, Math.ceil((durationMinutes - 60) / 1440))`) to avoid IEEE-754 float drift at exact boundaries like `25h00m` (`1440 / 1440 = 1.0`).

---

## 4. Migration Strategy, Risk & Rollback Plan

### Step 1: Pre-migration Read-Only Audit Query (No Writes)
Before executing any migration in production, run a read-only audit to report exact counts of `public.bookings`:
- Total rows
- Rows with UTC time exactly `12:00:00` (old frontend `toSafeDateISO` rows)
- Rows with UTC time ≠ `12:00:00` (e.g., demo seed or real timestamp rows)
- Rows where `end_date < start_date` or `end_date = start_date`
- Distinct `profiles.timezone` values

### Step 2: Additive, Idempotent Schema Migration
- Add columns on `public.bookings`:
  - `pickup_at timestamptz`
  - `return_at timestamptz`
  - `booking_timezone text NOT NULL DEFAULT 'Asia/Kolkata'`
  - `is_legacy_migrated boolean NOT NULL DEFAULT false`
  - `pricing_days_snapshot integer NULL`
- Normalize/resolve `profiles.timezone` while keeping legacy `'IST'` readable via a shared resolver map (default `'Asia/Kolkata'`).
- Add index: `idx_bookings_tenant_pickup_return ON public.bookings (tenant_id, pickup_at, return_at)`.
- Add check constraint with legacy guard: `CHECK (is_legacy_migrated OR return_at > pickup_at)` (prevents old same-day `12:00 PM → 12:00 PM` rows from failing migration).
- Update `create_booking_atomic` and `update_booking_atomic` to write `pickup_at`, `return_at`, `booking_timezone`, `pricing_days_snapshot` **and mirror `start_date`/`end_date`** during transition so older bundles remain compatible.

### Step 3: Idempotent Backfill (`WHERE pickup_at IS NULL`)
- Resolve shop timezone from `profiles.timezone` mapped to IANA (`'IST'` → `'Asia/Kolkata'`, fallback `'Asia/Kolkata'`).
- For old date-only / `T12:00:00.000Z` rows: convert calendar date to **12:00 PM in shop timezone** (e.g. `2026-12-20T12:00:00+05:30` = `2026-12-20T06:30:00Z`) for both `pickup_at` and `return_at`, set `is_legacy_migrated = true`, and save `pricing_days_snapshot = inclusiveDays`.
- For rows whose timestamp is already non-noon (e.g., demo rows created at `10:00` / `12:00`): preserve the exact instant and list them in the migration report as ambiguous/already-timed.
- Report exact counts: **migrated**, **skipped** (already populated), and **ambiguous** (non-noon or `start_date = end_date`).
- **Zero changes** to `total_amount`, `subtotal`, `discount`, `tax_*`, `payments`, or GST snapshots.

### Rollback Plan
1. Take a pre-migration snapshot/backup of `id, start_date, end_date, total_amount, subtotal, tax_amount` before running the production backfill.
2. Because `start_date` and `end_date` stay mirrored, rolling back app code only requires redeploying the previous backend + frontend builds — zero data loss.
3. To revert the schema migration itself: restore `create_booking_atomic` and `update_booking_atomic` from [`20261229_gst_snapshot_immutable.sql`](../supabase/migrations/20261229_gst_snapshot_immutable.sql) and drop the new additive columns/index/constraint (`pickup_at`, `return_at`, `booking_timezone`, `is_legacy_migrated`, `pricing_days_snapshot`).

---

## 5. Planned Shared Utilities & Implementation Order (Phase 2)

1. **Shared timezone & formatting utility** (backend + frontend mirror, using native `Intl.DateTimeFormat` with explicit `timeZone`):
   - `resolveIanaTimezone(raw)`: maps `'IST'` → `'Asia/Kolkata'`, `'GMT'` → `'Europe/London'`, `'GST'` → `'Asia/Dubai'`, `'SGT'` → `'Asia/Singapore'`, `'EST'` → `'America/New_York'`, `'PST'` → `'America/Los_Angeles'`; validates IANA zones; defaults to `'Asia/Kolkata'`.
   - `formatShopDateTime(iso, tz)` → `"5 Jan 2027, 10:30 AM IST"`.
   - `formatShopRange(pickupIso, returnIso, tz)` → `"5 Jan 2027, 10:30 AM → 6 Jan 2027, 6:00 PM IST"`.
   - `parseShopLocalToUtcIso(dateStr, timeStr, tz)` (never uses browser timezone silently).
   - `getShopDayBoundsUtc(dateRef, tz)` for `Today's Agenda`, `reminders.controller.ts`, and `assetStatus.service.ts`.
   - `calculateBillableDuration(pickupAt, returnAt, graceMinutes = 60)` returning duration minutes/hours, `billableDays`, `graceApplied`, and display label (`"26 hours · billed as 2 days"` / `"25 hours · billed as 1 day with grace"`).
2. **Database migration** (additive + idempotent + reversible) + read-only audit script + migration report.
3. **Backend API & Services:**
   - Strict server-side validation on create/update/extend/return: invalid datetime, `return_at <= pickup_at`, missing/invalid timezone, booking overlap (`existing.pickup_at < reqEnd && existing.return_at > reqStart`, plus turnaround buffer if configured), and maintenance overlap.
   - Rich 409 conflict messages naming asset, conflicting booking reference, customer name, and exact formatted `pickup_at → return_at` in shop TZ.
   - Use exact `return_at` in `lateFee.service.ts` (preserving formula & no ₹0 ledger row on waive) and verify server-side.
   - Add quote/preview support for editing times & extensions before saving, without silently rewriting paid/deposit/ledger history.
   - Update `public.controller.ts`, `export.service.ts`, `auth.controller.ts`, `reminders.controller.ts`, `assetStatus.service.ts`, `demo.service.ts`, and `database.types.ts`.
4. **Frontend Domain, Wizard & All Surfaces:**
   - Update types, `mappers.ts`, `bookingAvailability.ts`, `bookingPricing.ts`, `lateFee.ts`, `agenda.ts`, `assetReconciliation.ts`, and `utils.ts`.
   - Update Booking Wizard date+time step with next sensible shop-hour default, `return = pickup + 24h`, quick presets (`+4h`, `+12h`, `+1 day`, `+2 days`, `custom`), live duration/billable-days banner, same-day support, and past-pickup auto-check for "already handed over" with editable actual handover time.
   - Update all display surfaces: Wizard summary, `BookingSuccessView`, `BookingCard`, `BookingDetailsModal`, `BookingExtendPanel` (datetime + conflict check + price delta preview), `ReturnBookingModal`, `HandoverConfirmDialog`, `CalendarView`, `TodayAgendaList`, `Dashboard` operational strip, `CustomerDetails`, `AssetDetails` / `AssetHistoryTab` / `AvailabilityModal` / `AssetAvailabilityCalendar` / `AssetDeleteDialog`, `PublicInvoicePage`, `pdfGenerator` (vector + HTML), and WhatsApp copy.
5. **Tests & Verification:**
   - Verify all acceptance criteria below (including under a non-IST timezone like `TZ=UTC` or `TZ=America/New_York` to prove `Asia/Kolkata` displays `IST`).
   - Run frontend & backend tests, typecheck (`npm run typecheck:all`), and lint (`npm run lint:all`), and report actual results.

---

## 6. Approved Acceptance Tests (Phase 2 Verification Checklist)

- [ ] Same-day `10:00 AM → 6:00 PM` = 8 hours, billed **1 day**.
- [ ] `10:00 AM Day 1 → 11:00 AM Day 2` = 25 hours, billed **1 day with grace**.
- [ ] `10:00 AM Day 1 → 11:01 AM Day 2` = billed **2 days**.
- [ ] Asset booked `10:00 AM–6:00 PM` cannot be double-booked `5:00–7:00 PM`, but can be booked `6:00 PM` onwards if no turnaround buffer blocks it.
- [ ] Return before or equal to pickup is rejected both client-side and server-side.
- [ ] Old migrated booking totals, GST, and ledger rows are unchanged, and display `12:00 PM` times.
- [ ] Late return `2h30m` after `return_at`: `1h30m` billable after grace, fee = `dailyRateSum / 24 × 2`, rounded to ₹1; waive creates no ₹0 ledger row.
- [ ] Invoice, PDF, export, calendar, and detail views all show matching pickup/return date-times.
- [ ] Timezone test: shop in `Asia/Kolkata` viewed from another browser timezone still displays shop time labelled `IST`.
- [ ] Frontend/backend tests, typecheck, and lint executed with actual results reported, along with migration counts, changed files, and rollback steps.

---

## 7. Open Decisions Needed Before Starting Phase 2

1. **Column strategy:** Add `pickup_at` / `return_at` alongside mirrored `start_date` / `end_date` for safe rollback (**Recommended**), or rename columns in place?
2. **Legacy same-day rows (`start_date = end_date`):** Mark them `is_legacy_migrated = true` and use `CHECK (is_legacy_migrated OR return_at > pickup_at)` so old rows stay literally at `12:00 PM → 12:00 PM` without altering totals/times (**Recommended**)?
3. **Maintenance overlap rule:** `maintenance_logs` currently only has a single `date` column. Treat pending `maintenance_logs.date` as a full-day shop-TZ block, or also add optional `scheduled_start_at` / `scheduled_end_at` timestamps to `maintenance_logs`?
4. **Shop hours & turnaround buffer:** Neither exists in the schema yet. Default next sensible shop hour = next full hour inside `09:00–20:00` shop TZ (rolling to `10:00 AM` next day after `20:00`) and turnaround buffer = `0` min for now (**Recommended**)?
5. **Legacy `profiles.timezone` values:** Normalize existing `'IST'` → `'Asia/Kolkata'` (and the other 5 options to IANA zones) with backwards-compatible fallback (**Recommended**)?
6. **Pre-migration audit query:** Confirm whether to run the read-only audit query against the configured Supabase DB after approval to report exact row counts before executing any migration.
