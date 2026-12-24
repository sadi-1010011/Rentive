# Rentive Step 1 — Antigravity Launch-Gate Tickets

Prepared 25 December 2026 for Sadiq.

Goal: make Rentive chargeable and trustworthy. Step 1 is not new-feature work. It closes the launch gate from the market research/action plan: Razorpay activation, GST invoice, landing honesty/demo, counter-trust residuals, and export/backup/business basics.

## How to use this file

Paste **one ticket prompt at a time** into Antigravity. Do not paste the whole file as one mega-task.

Recommended order:

1. **S1-01 Razorpay activation diagnosis + fix** — first, because it blocks charging.
2. **S1-03 Landing honesty** — can run in parallel; copy/legal only.
3. **S1-02 GST invoice** — after S1-01 diagnosis is underway.
4. **S1-05 Counter-trust residuals** — small fixes, one batch with strict scope.
5. **S1-04 Read-only demo** — only after S1-02 GST fields/migration are deployed.
6. **S1-06 Export/backup/privacy + owner checklist** — code parts in parallel; domain/legal decisions are Sadiq's.

## Global rules for every ticket

- Start by auditing current branch + deployed behaviour. Report what is already fixed vs still open. Do not redo verified work.
- Work on a branch. One commit per phase. Stop and report after each phase gate.
- Before edits: run existing tests/typecheck/lint/build and report baseline pass/fail counts.
- Sadiq applies production migrations himself. Antigravity may create migrations and apply only to dev/staging after confirming project ref with Sadiq.
- Deploy order for schema changes: migration → backend → frontend.
- No secrets in code, logs, screenshots or reports. No env-var names/values in client UI.
- No money-maths changes unless the ticket explicitly says so. Ledger is source of truth.
- No scope drift: no WhatsApp automation, storefront, AI, API, Tally, vehicle/property features in Step 1.
- Evidence means tests, rendered PDFs, screenshots, grep output and exact figures — not “should work”.

Verified already — do not redo unless regression found: core money model exact settlement, double-booking/maintenance blocking, QR/SKU lookup, deletion guard, future early handover, backdated walk-in creation, late-fee maths/waive, Top Yielding from collections, trial date format, doubled-₹ fix, wizard/bookings search basics, deposit wording.

---

# S1-01 — Razorpay activation must persist

Priority: P0 launch blocker.  
Depends on: Sadiq checking Razorpay dashboard/webhook state if Antigravity cannot access it.

## Evidence

24 Dec 2026 fresh-session re-test: Starter Monthly ₹999 Razorpay **test** payment succeeded, Payment ID `pay_UFd6SRaEEkQ7Tx`, Rentive toasted “Upgraded to Starter!”, but Profile stayed “14-Day Free Trial · Trialing”, trial ending 5 Jan 2027, no Starter Active state, no plan dates, no receipt. Env-var text is now hidden. **Do not make another payment until root cause is known.**

## Scope

Phase 0 — diagnosis only, no code changes:

- Trace `pay_UFd6SRaEEkQ7Tx` through Razorpay order/subscription/payment records, webhook events/logs, backend verification endpoint, DB subscription/payment tables and tenant/profile mapping.
- Check: test/live mode mismatch, webhook URL/events selected, signature verification, raw-body parsing, idempotency, tenant/user mapping from notes/metadata, plan mapping, trial conversion logic, receipt/invoice creation, error swallowing, frontend toast source.
- Report root cause with evidence and the smallest fix. If dashboard access is needed, list exact screens/fields Sadiq must check; never ask for secret keys in chat.

Phase 1 — backend fix:

- Webhook is source of truth for activation/expiry; browser redirect/toast never activates alone.
- Signature-verified, idempotent webhook handling: same event replayed = no duplicate subscription/receipt/extension.
- Payment success persists: tenant, plan, status, current period start/end, Razorpay ids, amount/currency, receipt/invoice reference.
- Failed payment does not activate. Cancel takes effect at period end unless Sadiq decides otherwise.
- Plain client errors only; detailed reason logged server-side without secrets.

Phase 2 — frontend/billing state:

- Profile/billing shows plan, status, period dates, trial conversion, receipt link/download if available.
- After checkout, UI polls/refetches subscription state; success toast only after backend-confirmed activation or clear “payment received, activating” state.
- Plan limits reflect paid plan after reload and fresh login.

## Out of scope

Pricing changes, new plans, coupons, GST invoice for Rentive's own subscription beyond receipt basics, WhatsApp/storefront features.

## Acceptance

- Root cause for `pay_UFd6SRaEEkQ7Tx` explained with evidence.
- Webhook fixture/replay tests: success activates once, duplicate changes nothing, bad signature rejected, failed payment does not activate, wrong tenant/plan rejected.
- One controlled test-mode payment **only after Sadiq approves** activates plan, persists after reload/fresh login, shows dates/receipt, and plan limits update.
- No env-var names/values or internal setup text in UI.
- Full suites green vs baseline.

## Paste-ready prompt

```text
Ticket S1-01: Fix Rentive Razorpay plan activation persistence.

Context: On 24 Dec 2026 a Razorpay TEST payment for Starter Monthly ₹999 succeeded (Payment ID pay_UFd6SRaEEkQ7Tx) and Rentive toasted "Upgraded to Starter!", but Profile stayed on 14-Day Free Trial/Trialing with no plan dates or receipt. Do not make another payment and do not ask me for secret keys.

Phase 0 diagnosis only: audit current branch/deployed code and trace this payment through Razorpay order/subscription/payment records, webhook events/logs, verification endpoint, DB subscription/payment tables and tenant mapping. Check mode mismatch, webhook URL/events, signature verification, raw-body parsing, idempotency, metadata tenant/plan mapping, trial conversion, receipt creation, swallowed errors and frontend toast source. Stop and report root cause with evidence, exact files involved, and smallest fix. If you need Razorpay dashboard facts, list the exact screens/fields for me to check.

After I approve the fix: implement backend-first. Webhook must be source of truth, signature-verified and idempotent. Persist tenant, plan, status, period start/end, Razorpay ids, amount/currency and receipt reference. Failed payment must not activate. Frontend must refetch/poll backend subscription state and only show upgraded success after backend confirmation; otherwise show "payment received, activating". Profile must show plan/status/dates/receipt after reload and fresh login.

Scope lock: no pricing/plan changes, no coupons, no unrelated refactors, no secrets or env-var names in UI/logs. Baseline tests first, branch, one commit per phase, stop/report after diagnosis and after backend tests. Acceptance: duplicate webhook replay changes nothing, bad signature rejected, failed payment does not activate, and one controlled test payment only after my approval activates and persists.
```

---

# S1-02 — GST invoice customers can trust

Priority: P0 launch blocker.  
Depends on: Sadiq applying production migration; SAC confirmed by Sadiq/CA or left blank.

## Evidence

24 Dec re-test: invoice figures exact, but PDF was 2 pages, item sub-line showed UUID instead of SKU/serial, single GST 18% line with no CGST/SGST/IGST split or place of supply, Rentive support footer instead of shop-only footer. Public landing now claims GST-ready split invoices; product must match claim before charging.

## Scope

Use the earlier Ticket B conditions; this ticket restates them as the Step 1 version.

- Settings: shop state, business email, GSTIN, SAC code as shop setting. SAC blank by default, hidden when unset, never hard-coded or placeholder-anchored.
- Booking: place of supply snapshot at creation. If not supplied and shop state known, store shop state. Later shop-state changes must not flip old invoices.
- GST presentation only: intra-state CGST+SGST, inter-state IGST, unknown state single GST line with settings hint. Integer paise; CGST+SGST exactly equals tax_amount. Half-rate labels clean, e.g. 9% not 9.0%.
- Invoice item lines: name + SKU/serial, never UUID. Deposit settlement, late/damage fees, payments, balance due/refundable reconcile to ledger.
- Footer: shop name/contact/GSTIN/business email only. No owner/login email fallback. If business email blank, omit email line and show phone. Small “Generated by Rentive” is acceptable; Rentive support contact is not.
- PDF: A4, one page for normal 1-item and 5-item bookings. Public invoice page matches PDF figures/tax split and exposes no auth email or extra profile fields.
- Validation: state/place of supply canonical Indian states/codes only; SAC trimmed digits only or null; GSTIN prefix state code validated; partial profile updates do not null omitted fields.
- Migration idempotent; booking RPC diff proves only place_of_supply persistence changed, ledger/handover/return/grant behaviour unchanged.

## Out of scope

Money-maths changes, Razorpay, landing/demo, formatter creation, inline place-of-supply editing for old bookings, hard-coded SAC.

## Acceptance fixture

FRESH booking: item “FRESH Camera Test / FRESH-SKU-001”, subtotal ₹2,500, CGST ₹225 + SGST ₹225 intra-state or IGST ₹450 inter-state, late ₹500, damage ₹750, total ₹4,200, paid ₹1,000, deposit applied ₹3,200, due ₹0, refundable ₹1,800, shop footer/GSTIN, SAC only if configured, one page. Rendered PDF evidence required.

## Paste-ready prompt

```text
Ticket S1-02: Finish Rentive GST invoice detail.

Context: Invoice figures already agree with the ledger, but the 24 Dec re-test showed a 2-page PDF, UUID instead of SKU/serial, single GST line with no CGST/SGST/IGST split or place of supply, and Rentive support footer. Public landing claims GST-ready split invoices, so product must match before charging.

Proceed in phases with stop/report gates. Phase 0: baseline tests/typecheck/lint/build, audit current branch/deployed state, restate acceptance. Phase 1: migration + backend + GST helper + unit tests. I apply production migration myself; show full SQL, prove idempotent, deploy order migration -> backend -> frontend. Prove create_booking_atomic/update_booking_atomic diff only adds place_of_supply persistence; ledger inserts, handover/return timestamps and REVOKE/GRANT unchanged. Phase 2: settings + wizard + booking detail UI with screenshots. Phase 3: PDF + public invoice with rendered PDF evidence.

Rules: GST split is presentation-only in integer paise; CGST+SGST must exactly equal tax_amount. Snapshot resolved place of supply at booking creation. Unknown state = single GST line, never guess. SAC is a shop setting, blank by default, hidden when unset, no hard-coded/placeholder SAC. Business email only on invoice; never owner/login email; blank email omits the line. Validate state/place of supply and SAC server-side. Public invoice returns only needed business fields, never auth email.

Scope lock: no money-maths/ledger changes, no Razorpay, no landing/demo, no new formatter, no inline place-of-supply editing for old bookings.

Acceptance: FRESH Camera Test / FRESH-SKU-001, subtotal ₹2,500, CGST ₹225 + SGST ₹225 intra-state or IGST ₹450 inter-state, late ₹500, damage ₹750, total ₹4,200, paid ₹1,000, deposit applied ₹3,200, due ₹0, refundable ₹1,800, shop footer/GSTIN, SAC only if configured, one-page A4 PDF for 1-item and 5-item bookings. Full suites green vs baseline.
```

---

# S1-03 — Landing honesty, pricing clarity and legal copy

Priority: P0/P1. Can run parallel with S1-01/S1-02. Copy/legal only, no pricing redesign yet.

## Evidence

24 Dec public review: headline “Run your entire rental business from one calm dashboard”, six verticals, Starter/Growth/Pro pricing, 14-day no-card trial, apps coming soon, support/legal pages present. Gaps: absolute claims without proof, mock metrics not labelled sample, Pro “unlimited everything” beside caps, WhatsApp automation gating easy to miss, tax treatment unstated, trial-data retention vague, no testimonials/named customers/legal entity details, GST-split claim must not outrun S1-02 deployment.

## Scope

Audit and fix copy across landing, About, Contact, Privacy, Terms, metadata/JSON-LD:

- Soften or prove: “zero double-bookings”, “100% conflict-free”, “set up in under 2 minutes”, “save 15+ hours every week”, “trusted across verticals”.
- Label mock dashboard names/metrics as sample/demo data.
- Pricing clarity: monthly vs annual-billed monthly equivalent, GST/VAT included or excluded, limits, overage behaviour, WhatsApp manual vs automated by tier, Pro caps beside any “unlimited” wording.
- Trial/cancel/refund/data-retention wording consistent across FAQ, pricing and Terms. State grace period length or remove reassurance that data simply stays ready.
- App/PWA honesty: web/mobile-friendly now, Android/iOS coming soon; claim installable PWA only if manifest/service worker/install criteria verified.
- Demo CTA only when S1-04 demo works; until then trial/contact CTA only.
- Legal/trust placeholders for Sadiq to fill: operating entity, address, GSTIN, governing law, support hours/language, privacy contact, sub-processors, retention/deletion/export process. Do not invent these.
- GST invoice claim wording must match deployed S1-02 state. If S1-02 not deployed, say GST invoices without split claim or delay claim until deploy.

## Out of scope

Rebrand, new pricing tiers, new landing design, testimonials fabrication, SEO content programme, demo implementation.

## Acceptance

- Grep evidence: no unsupported absolute claims, no available-on-Android/iOS claim, no demo CTA before demo works, no “unlimited everything” beside caps without qualification.
- Screenshots: hero, pricing, FAQ, footer, About, Contact, Privacy, Terms.
- Pricing/trial/cancel/retention statements consistent everywhere.
- Owner-decision placeholders listed clearly for Sadiq; none invented.

## Paste-ready prompt

```text
Ticket S1-03: Rentive landing honesty and pricing/legal copy cleanup.

Context: Public site is polished but proof-light. It claims zero double-bookings, setup in under 2 minutes, save 15+ hours/week, trusted across verticals, GST-split invoices, Pro unlimited everything beside caps, and WhatsApp automation that is actually Pro-only. Mock dashboard metrics are not labelled sample. Pricing tax treatment and trial-data retention are unclear. No self-serve demo yet.

Audit current deployed copy first and report what is already fixed. Then edit copy only across landing, About, Contact, Privacy, Terms and metadata/JSON-LD. Soften or prove absolute claims, label sample metrics, qualify unlimited wording with caps, state pricing tax treatment/limits/overage/WhatsApp gating, make trial/cancel/refund/retention consistent, keep app/PWA claims honest, and show demo CTA only if demo actually works. GST split claim must match deployed invoice behaviour; if S1-02 is not deployed, do not claim split invoicing yet.

Do not invent testimonials, customers, legal entity, address, GSTIN, governing law or certifications. List owner-decision placeholders for me. No pricing redesign, no rebrand, no demo implementation in this ticket.

Acceptance: grep evidence for removed claims, screenshots of hero/pricing/FAQ/footer/About/Contact/Privacy/Terms, and a short list of placeholders needing my decision. Baseline and final build/lint/test status reported.
```

---

# S1-04 — Server-enforced read-only demo

Priority: P1. Start only after S1-02 GST migration/fields are deployed.

## Evidence

No self-serve demo found publicly. Earlier design decision: shared interactive demo account is unsafe; use backend-signed short-lived read-only demo token, not a real GoTrue JWT in visitor hands.

## Scope

- Backend-signed demo token: fixed HMAC-SHA256, payload only demo tenant id, iat, exp 1 hour, scope/purpose. No email/profile data.
- `DEMO_TOKEN_SECRET` at least 32 random bytes; missing/short secret with demo enabled fails closed with plain message naming no env vars. Secret never in frontend env, logs or errors.
- Verification: constant-time signature check, expiry, malformed/tampered/wrong-secret/expired/prefix-confusion tokens rejected. Demo token never falls through to Supabase JWT path or vice versa.
- Every request confirms demo tenant still `is_demo = true`, so disabling tenant revokes tokens.
- Default-deny writes: every non-GET/HEAD/OPTIONS demo request 403 across current/future protected routes. Demo minting and cron-secret reset are not demo-token routes. Billing webhook keeps own signature verification.
- Audit every GET route for tenant scoping/IDOR. Demo token + real account ids returns 404/403.
- Frontend: gate direct Supabase/Storage/realtime calls in demo mode; real session takes precedence; login/logout/expiry/tab close clears demo token; friendly read-only message on write attempts.
- Seed: fictional camera-rental shop marked Demo, SAC blank, fictional GSTIN, relative dates, exact ledger maths. Lazy reset if stale over 6 hours, mutex/advisory-lock note, reset idempotent, no public Reset button.
- Demo tenant hardening: setup idempotent, random unknown password, email confirmed, demo email from env, no token/credential logging, ban password login if possible without breaking service-role access.
- Rate limit minting; `DEMO_ENABLED=false` plain message.

## Out of scope

Per-visitor ephemeral tenants, interactive demo, money-maths changes, Razorpay, formatter, analytics additions.

## Acceptance

- Token tamper/expiry/wrong-secret/prefix-confusion rejected; valid token reads demo tenant only.
- Demo token against GoTrue/PostgREST/Storage direct APIs rejected.
- Representative writes across assets, bookings/payments/return/share-token, categories, customers/documents, maintenance, notifications, analytics, auth profile/delete, billing checkout/verify all 403 as demo and still work as real user.
- IDOR checks pass; real account unchanged after reset; reset twice succeeds; lazy reset works; rate limit/disabled/missing-secret paths plain.
- Demo maths exact: live booking due ₹10,700 / deposit ₹10,000; settled due ₹0 / refunded ₹5,000; invoice CGST ₹765 + SGST ₹765, one page.
- Full suites green vs baseline. Sadiq applies production migration.

## Paste-ready prompt

```text
Ticket S1-04: Rentive server-enforced read-only demo.

Start only after S1-02 GST migration/fields are deployed. Do not use a shared interactive demo account or give visitors a real GoTrue JWT. Use a backend-signed short-lived read-only demo token.

Checkpoint 1: migration + backend + tests, stop/report. I apply production migration myself, order migration -> backend -> frontend. Token: fixed HMAC-SHA256, payload only demo tenant id, iat, exp 1 hour, scope demo_readonly. DEMO_TOKEN_SECRET >=32 random bytes; missing/short fails closed with plain message naming no env vars. Constant-time verify, expiry, tamper/wrong-secret/prefix-confusion rejected. Confirm is_demo=true in DB every request. Default-deny all non-GET/HEAD/OPTIONS demo requests with 403 across protected routes. Audit all GET routes for tenant scoping/IDOR and report the list.

Checkpoint 2: frontend session/banner/CTAs + end-to-end evidence. Gate direct Supabase/Storage/realtime calls in demo mode. Real session takes precedence; login/logout/expiry/tab close clears demo token. Friendly read-only message, no public Reset button. Seed fictional camera-rental demo shop, SAC blank, fictional GSTIN, relative dates, exact maths: live due ₹10,700/deposit ₹10,000, settled due ₹0/refunded ₹5,000, invoice CGST ₹765+SGST ₹765 one page. Lazy reset after 6 hours, reset idempotent, minting rate-limited, DEMO_ENABLED=false plain.

Scope lock: no money-maths/ledger/booking/invoice changes, no Razorpay, no formatter, no ephemeral tenants. Acceptance evidence: token attacks rejected, direct Supabase surface rejected, representative writes 403 as demo and work as real user, IDOR 404/403, reset twice succeeds, full suites green vs baseline.
```

---

# S1-05 — Counter-trust residuals batch

Priority: P1. Small fixes only; cancelled-booking money state needs phase-0 decision report.

## Evidence

24 Dec re-test residuals:

- Same-day early handover blocked: booking today, pickup later, button/toast says confirm early handover but no confirm dialog.
- Backdated wizard inconsistency: first run auto-checks “Already handed over” with start-date handover time; second run does not. Wizard state persists between bookings.
- Asset detail ungrouped ₹ values; wizard/review/confirmation decimals; datetime inputs US format.
- Search debounce shows stale results/transient “No items found” for seconds; page skeletons/analytics/bookings/wizard lag up to ~15s in test.
- Cancelled booking detail still showed balance due ₹2,950 and deposit held/refundable with Apply/Refund actions. Expected cancelled state must be explicit and safe.

## Scope

Phase 0 — audit + cancelled-state proposal:

- Confirm which residuals still reproduce on current branch/deployed build.
- For cancelled bookings, report current ledger/state transitions and propose exact policy for: cancel before handover with no advance, advance paid, deposit collected, deposit not collected, cancel after handover. Default recommendation: cancelled before handover => rent/fees not due, balance due ₹0, deposit applied disabled, deposit refundable only if actually collected, advance refund/credit state explicit, audit reason retained. Wait for Sadiq approval if policy differs.

Phase 1 — fixes:

- Same-day/future pickup: offer Hand Over Early with confirm dialog whenever pickup time has not arrived; record actual handover time; late/early fee logic unchanged unless explicitly approved.
- Wizard state reset between bookings; backdated defaults every run: auto-check already handed over, handover time defaults to start date/time, no carried customer/dates/deposit unless user explicitly duplicates.
- One Indian ₹ formatter and date/datetime display everywhere, including asset detail, wizard, review, confirmation, invoice surfaces in scope. No second formatter.
- Search UX: no false “No items found” while loading/debouncing; show searching state; stale results cleared or marked.
- Lag: profile worst surfaces, fix obvious N+1/over-fetch/render causes within scope; report before/after timings. Do not rewrite architecture in this ticket.

## Out of scope

New booking features, pricing, WhatsApp, storefront, money-maths changes beyond approved cancelled-state transitions, performance rewrite.

## Acceptance

- Same-day booking before pickup can early-hand-over with confirm and actual time recorded.
- Two backdated bookings in a row both auto-check with start-date handover defaults; wizard does not carry prior state.
- Asset detail shows ₹2,500 / ₹50,000 / ₹1,99,999 style grouping; no ungrouped large values; dates unambiguous.
- Search never flashes false empty state during debounce.
- Cancelled booking scenarios match approved policy exactly, with ledger evidence.
- Lag report with before/after timings for bookings, analytics, wizard open and search.
- Full suites green vs baseline.

## Paste-ready prompt

```text
Ticket S1-05: Rentive counter-trust residuals batch.

Phase 0 audit first: confirm which 24 Dec residuals still reproduce on current branch/deployed build. Residuals were same-day early handover blocked without confirm dialog, backdated wizard auto-check inconsistency due to persisted wizard state, asset-detail ungrouped ₹, decimals/US datetime inputs, search debounce false empty/stale states, page lag, and cancelled booking still showing due ₹2,950 plus deposit held with Apply/Refund.

For cancelled bookings, stop after Phase 0 with a state/ledger proposal covering cancel before handover with no advance, advance paid, deposit collected, deposit not collected, and cancel after handover. My default expectation: cancelled before handover means balance due ₹0, deposit apply disabled, deposit refundable only if actually collected, advance refund/credit explicit, reason retained. Do not change money maths beyond approved cancelled-state transitions.

After approval, fix: Hand Over Early with confirm whenever pickup time has not arrived including start day; wizard state reset between bookings; backdated defaults every run; one shared Indian ₹/date formatter everywhere in scope; search loading state with no false "No items found"; profile and fix obvious lag causes with before/after timings.

Scope lock: no new booking features, pricing, WhatsApp, storefront or architecture rewrite. Acceptance: same-day early handover works, two backdated bookings in a row behave identically, asset detail grouping correct, search has no false empty flash, cancelled scenarios match approved policy with ledger evidence, lag timings reported, full suites green vs baseline.
```

---

# S1-06 — Export, backup, privacy and business basics

Priority: P1. Code parts plus Sadiq owner checklist.

## Evidence

Public review found privacy/terms and Supabase named, but no clear export/backup/restore, retention periods, legal entity/address/GSTIN, governing law, sub-processor list beyond Supabase, breach process, SLA/status or security certification. Rentive will hold customer phone numbers, ID copies, deposit and payment records; trust basics are part of the product.

## Code scope

- Data export for tenant owner: assets, customers, bookings, payments/ledger, invoices metadata in CSV and/or JSON. Export scoped to tenant, authenticated, audit-logged, no other tenant data, no secrets/tokens.
- Account/workspace deletion and export request flow or clear manual process with confirmation and retention exceptions.
- ID document controls: private storage, signed/expiring access, role checks, retention/deletion setting or documented default, audit log for view/download/delete where feasible.
- Backup/restore runbook: what is backed up, frequency, retention, restore steps, last restore-drill date/result. Code only where needed; do not claim backups that do not exist.
- Privacy/security page content hooks for Sadiq-approved facts: sub-processors, data categories, retention, deletion/export, breach contact/process, support contact.
- Admin/support access rules documented; no silent access to customer ID documents.

## Owner checklist for Sadiq

- Domain purchase/pointing and support email on own domain.
- Trademark/company-name check for Rentive in India; note rentive.ai collision.
- Legal entity, address, GSTIN, governing law, invoice issuer details.
- CA confirmation for SAC code and GST invoice format.
- Razorpay live-mode KYC, webhook secret rotation, settlement account checks.
- Privacy/terms review with qualified professional before public launch; this ticket is not legal advice.

## Out of scope

DPDP certification claims, security certification, SLA promises, custom enterprise DPA, data warehouse/analytics.

## Acceptance

- Export contains only requesting tenant data; test with two tenants/IDOR ids.
- Export/deletion/ID-access audit evidence.
- Backup/restore runbook with actual provider settings and restore-drill result or explicit gap.
- Privacy/security copy matches implemented reality; placeholders listed, none invented.
- Owner checklist returned with decisions needed from Sadiq.

## Paste-ready prompt

```text
Ticket S1-06: Rentive export, backup, privacy and business basics.

Context: Rentive will hold customer phone numbers, ID copies, deposits and payment records. Public pages mention privacy/Supabase but export/backup/restore, retention, legal entity, sub-processors and breach process are unclear. Do not invent legal facts or claim compliance/certification.

Audit current implementation first. Then implement tenant-scoped data export for assets, customers, bookings, payments/ledger and invoice metadata in CSV and/or JSON, authenticated and audit-logged, with IDOR tests using another tenant's ids. Add or document account/workspace export/deletion flow. Tighten ID document controls: private storage, signed/expiring access, role checks, retention/deletion default or setting, audit view/download/delete where feasible. Produce backup/restore runbook from actual provider settings, including frequency, retention, restore steps and restore-drill result or explicit gap.

Update privacy/security copy only with implemented facts. List placeholders/decisions for me: domain, trademark/company-name check, legal entity/address/GSTIN, governing law, SAC/CA confirmation, Razorpay live KYC/webhook checks, professional privacy/terms review.

Scope lock: no DPDP/security certification claims, no SLA promises, no enterprise DPA, no analytics warehouse. Acceptance: export isolation tests pass, ID-access controls evidenced, backup/restore runbook accurate, copy matches reality, owner checklist clear, full suites green vs baseline.
```

---

# Step 1 exit gate — Rangu re-test checklist

After S1-01 to S1-06 deploy, Rangu re-tests in fresh session:

1. Razorpay controlled test payment activates and persists; duplicate webhook/replay safe; receipt/dates/limits correct.
2. GST invoice intra-state, inter-state, unknown-state PDFs one page with exact figures.
3. Landing/pricing/legal claims match product; demo CTA only if demo works.
4. Demo logged-out: read-only, isolation, IDOR, reset, exact maths.
5. Same-day early handover, two backdated bookings, formatter/search/cancelled-booking scenarios.
6. Export isolation and ID-document access controls.
7. Regression core: double-booking, maintenance block, QR, deletion guard, money model exact settlement, late fee/waive, Top Yielding.

**Pass rule:** if Razorpay, GST invoice, landing claims or demo isolation fail, Rentive is not chargeable yet. Fix forward; do not launch around it.
