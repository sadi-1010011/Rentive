# Rentive — Round 2 tickets (from the 22 Dec re-test)

What's already fixed and verified — don't redo: list refresh, inventory search,
cancelled-booking visibility, IST defaults, core input truncation.

Suggested order for one evening session: **1 → 3 → 5** tonight (money truth,
deletion guard, name-space bug — all small-to-medium), then **2 → 4 → 6**.
Ticket 1 is the root cause of half the list: ledger, balance, dashboard and
invoice each compute money their own way. Fix the model once and 2 and 6 get
much smaller.

---

## Ticket 1 — One money model: ledger rows, balance, revenue

**Repro (re-test):** Recorded a ₹1,000 payment. Balance dropped correctly, but
the payment has **no row in the ledger**. Dashboard revenue rose by the full
₹2,950 booking value — including ₹1,950 still unpaid, excluding ₹1,250 of fees.
Added ₹500 late + ₹750 damage fees: balance due stayed ₹1,950, and deposit
refundable fell only by the damage fee (₹5,000 → ₹4,250), not the late fee.
Booking confirmation calls the ₹5,000 deposit "Amount Paid Upfront" while the
ledger shows Deposit Held ₹0 until manually held.

**The model to implement (single source of truth, everything derived):**

- Every money movement is a ledger row: rent charge, payment, late fee,
  damage fee, deposit held, deposit refund, deposit applied to balance.
  No balance or total is stored separately — all are sums over rows.
- `amount_due = rent + late_fees + damage_fees − payments − deposit_applied`
- `deposit_refundable = deposit_held − deposit_applied − deposit_refunded`
- Fees increase `amount_due`. At settlement the shop either collects the
  balance in cash **or** applies deposit against it — never both for the
  same rupee. Applying deposit writes a `deposit_applied` row.
- Dashboard revenue = **collections** (payments + deposit applied), not
  booking value. Unpaid balances show separately as receivables.
- Deposit is either held at booking creation (row written then) or not
  claimed as paid anywhere. Confirmation, ledger and booking detail must agree.

**Acceptance test (exact numbers):** Rent ₹2,950, deposit ₹5,000 held,
payment ₹1,000, late fee ₹500, damage fee ₹750.
→ Ledger shows all five rows. Amount due = ₹3,200. Deposit refundable = ₹5,000.
Apply ₹3,200 of deposit at settlement → amount due ₹0, refundable ₹1,800,
revenue collected = ₹4,200, receivables = ₹0. Invoice, dashboard and booking
detail show the same figures.

**Copy-paste prompt:**
> In Rentive, make the payment ledger the single source of truth for money.
> Every movement (rent charge, payment, late fee, damage fee, deposit held,
> deposit refunded, deposit applied to balance) must be a ledger row, and
> balance due, deposit refundable, dashboard revenue and receivables must all
> be derived from those rows — no separately stored totals. Fees must increase
> amount due; deposit can be applied against the balance at settlement (writing
> a ledger row) so a fee is never charged twice. Dashboard revenue must count
> collections only, with unpaid balances as receivables. Currently a recorded
> ₹1,000 payment reduces the balance but has no ledger row, revenue counts
> unpaid booking value and excludes fees, and fees don't change the balance.
> Add a test: rent 2950, deposit held 5000, payment 1000, late fee 500,
> damage fee 750 → amount due 3200, refundable 5000; apply 3200 deposit →
> due 0, refundable 1800, collected 4200.

---

## Ticket 2 — Invoice that reflects the actual money

**Repro:** Final invoice for a completed rental: 2 pages (page 2 near-blank),
item shown as "Multiple Items" with no name or serial, single GST line (no
CGST/SGST split, no SAC), **no lines for late fee, damage fee or deposit
settlement**, footer carries Rentive's contact instead of the shop's,
customer name printed as "RETESTCustomer".

**Fix:** Generate the invoice from the Ticket 1 ledger rows. One page. Each
item named with serial. Fee lines, deposit held/applied/refunded lines,
payments received, balance due. GST split CGST/SGST (intra-state) or IGST,
with SAC field. Shop's own name/contact in the footer.

**Copy-paste prompt:**
> Rebuild Rentive's invoice PDF to render from the booking's ledger rows:
> item name + serial per line, rent, late/damage fee lines, deposit held /
> applied / refunded, payments received, balance due. Split GST into
> CGST+SGST or IGST with an SAC field. Fit on one page (currently spills to a
> near-blank page 2), and put the shop's contact in the footer instead of
> Rentive's. Use Indian number formatting (₹1,950.00) throughout.

---

## Ticket 3 — Deletion guard for assets with bookings

**Repro:** Deleted an asset with a live "Ready for Pickup" booking after a
generic confirm with no warning — then successfully handed over and completed
the orphaned booking.

**Fix:** Block deletion (offer archive instead) when any non-cancelled booking
or open maintenance ticket references the asset. Server-side check, not just
UI. Handover/return must also refuse if the asset is missing/archived, as a
belt-and-braces guard for already-orphaned rows.

**Copy-paste prompt:**
> In Rentive, prevent deleting an asset that has any non-cancelled booking or
> open maintenance ticket — enforce it on the server and offer archive instead
> in the UI with a message naming the blocking booking. Also guard handover
> and return so a booking whose asset is deleted/archived cannot be handed
> over. Currently an asset with a live booking deletes silently and the orphan
> booking can still be handed over and completed.

---

## Ticket 4 — Razorpay live, internal messages hidden

**Repro:** Profile shows clients a "Razorpay setup pending" message including
internal environment-variable names; "Choose Starter" only toasts that the
gateway isn't configured. Nobody can subscribe.

**Fix:** Configure Razorpay (test mode first, then live keys), wire
subscription checkout + webhook to activate the plan, and remove every
internal/setup message from client-facing screens — if the gateway is ever
unconfigured, show a plain "Payments are temporarily unavailable" with no
internals. This one needs your Razorpay account keys, so it's the only ticket
that can't be fully delegated to a coding agent.

**Copy-paste prompt:**
> Wire Razorpay subscriptions into Rentive: checkout for the Starter plan,
> webhook handling to activate/expire the plan on payment success/failure,
> and plan status reflected in Profile. Remove all client-visible internal
> setup messaging (currently the Profile page shows env-var names when
> Razorpay is unconfigured) — replace with a generic unavailable message.
> Read keys from environment variables; never render their names or values.

---

## Ticket 5 — Name spaces, early handover, backdated walk-ins

**Repro:** Customer name field eats spaces while typing ("RETEST Customer" →
"RETESTCustomer", also on the invoice) — likely trim on every keystroke.
Early handover still locked with no on-screen reason (button looks enabled);
backdated bookings impossible, so a walk-in who took the item yesterday
can't be recorded.

**Fix:** Trim only on blur/submit, never per keystroke. Allow handover before
the scheduled time with a confirm ("Hand over early?"); allow booking start
in the past with the actual handover time recorded. If anything stays
disabled, the reason sits next to the button, not in a delayed toast.
Bonus while you're here: prompt for a late fee on return when return time
passes the scheduled return (re-test returned 1+ hour late, nothing calculated).

**Copy-paste prompt:**
> Three Rentive fixes: (1) the customer name input strips spaces while typing
> — trim only on blur/submit; check other text inputs for the same pattern.
> (2) Allow early handover with a confirmation, and allow backdated bookings
> recording the actual handover time; any disabled action must show its reason
> inline. (3) On return past the scheduled return time, prompt with a
> calculated late fee the shop can edit or waive.

---

## Ticket 6 — Small trust leaks (batch, ~30 min)

- ₹ Indian formatting everywhere: booking detail, ledger, analytics, invoice
  still show ₹2500.00 / ₹1999999. One shared formatter, used by all surfaces.
- Dashboard "Available 100%" while an item is booked today; Top Yielding
  Assets ₹0 despite bookings (should derive from Ticket 1 collections).
- "New Booking" quick action does nothing when the URL already contains
  `?openWizard=true`.
- Trial end date "5/1/2027" is ambiguous — show "5 Jan 2027".
- Landing page: app claims vs "Coming Soon" badges; add a demo account with
  sample camera-rental data (this is also the top of the design-partner pitch).

**Copy-paste prompt:**
> Batch of Rentive polish fixes: use one Indian-format currency formatter
> (₹1,950) on booking detail, ledger, analytics and invoice; fix dashboard
> availability to count items booked today and Top Yielding Assets to derive
> from collections; make the New Booking quick action work when the URL
> already has ?openWizard=true; format dates as "5 Jan 2027" instead of
> ambiguous numeric dates.

---

## After this round

Say the word and I'll re-run the full cycle on the test account — book, pay,
hand over early, return late with fees, settle deposit, check ledger /
dashboard / invoice agree to the rupee, try the deletion guard, and subscribe
through Razorpay. If Ticket 1's acceptance numbers hold everywhere, Starter is
chargeable and the next conversation is design partners, not fixes.
