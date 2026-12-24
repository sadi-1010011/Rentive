# GST Invoicing & PDF Layout

This document describes Rentive's GST invoice display, validation, snapshotting, and PDF generation rules.

## 1. Calculation & Split Rules

- **Presentation-only split:** GST split is calculated in **integer paise** inside [src/lib/domain/gst.ts](../src/lib/domain/gst.ts) so `CGST + SGST === tax_amount` exactly with no floating-point drift or ledger mutations.
- **Intra-state supply** (`business_state === place_of_supply`): splits GST evenly into **CGST** + **SGST** (any odd paisa goes deterministically so the sum matches `tax_amount`).
- **Inter-state supply** (`business_state !== place_of_supply`): displays a single **IGST** line at the full rate.
- **Unknown state** (either shop state or booking place of supply missing): renders a single **GST** line and **never guesses** CGST/SGST/IGST.

## 2. Place of Supply Snapshotting

- Schema migration: `supabase/migrations/20261225_gst_invoice_detail.sql` (applied to production).
- Shop settings on `public.profiles`: `business_state`, `sac_code`, `business_email`, `tax_id`, `tax_enabled`, `tax_rate`, `invoice_prefix`, `invoice_terms`, `business_address`, `logo_url`.
- `bookings.place_of_supply` is **snapshotted at booking creation** inside `create_booking_atomic` / `update_booking_atomic` so later shop edits do not rewrite historical invoices.

## 3. Server-Side Validation (`backend/src/utils/gst.ts`)

- **`validateCanonicalIndianState`:** Accepts official Indian state/UT names or 2-digit CBIC GST codes; blank stores `null`; invalid strings return HTTP `400`.
- **`validateTaxId`:** Blank stores `null`. Values matching the 15-character Indian GSTIN shape must start with a valid 2-digit CBIC state code and are uppercased; non-GSTIN international tax IDs are left untouched.
- **`validateSacCode`:** Optional digits-only string (max 10 digits); blank stores `null`. **No hard-coded or placeholder SAC is ever inserted**; SAC is hidden on invoices when unset.

## 4. Invoice Content & Privacy Rules

- **Item identifiers:** Always shows asset **SKU** (never internal UUIDs).
- **Footer & contact email:** Uses the shop's configured `business_email` only — **never** the owner's Auth login email. Blank `business_email` omits the line.
- **Public invoice (`GET /api/public/invoices/:token` → `/i/:token`):** Returns only the business/booking fields required to render the invoice; never exposes auth emails or internal tenant metadata.
- **PDF output (`src/lib/pdfGenerator.ts`):** Uses `html2pdf.js` formatted to fit a **single A4 page** for standard 1-item and 5-item bookings (0.35 in margins).

## 5. Tests

- Backend validation tests: `npm --prefix backend test` (`backend/src/__tests__/core.test.ts`).
- Frontend GST split & PDF HTML tests: `npm test` (`src/lib/domain/__tests__/gst.test.ts`, `src/lib/__tests__/pdfGenerator.test.ts`).
