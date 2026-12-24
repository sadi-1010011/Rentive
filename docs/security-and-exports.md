# Security, ID Documents, Data Export & Audit Logs

This document summarizes the **actually implemented** tenant-isolation, KYC document, export, deletion, and audit-logging controls.

> **No compliance/certification claims:** This document does not claim DPDP, SOC 2, ISO 27001, or enterprise DPA compliance, nor uptime/recovery SLAs. Review legal obligations and privacy notices with qualified counsel before paid launch.

## 1. Authentication & API Hardening

- **JWT verification:** Protected Express routes verify Supabase access tokens (`requireAuth`) and scope every query via `requireTenantId(req)`. Client-supplied `tenant_id` query parameters are ignored.
- **HTTP security:** `helmet`, strict `CORS_ORIGIN` allowlist, 1 MB JSON body limit, and `express-rate-limit` (300 req / 15 min on `/api`, stricter limits on public lead/demo routes).
- **Row Level Security:** Enabled on every table in `public`. Service-role-only tables (`billing_webhook_events`, `audit_logs`, etc.) have zero `anon`/`authenticated` policies.

## 2. Customer ID Documents (`customer-documents` Bucket)

- **Private bucket:** `customer-documents` is configured `public = false` (10 MB limit, JPEG/PNG/WebP/PDF only).
- **Storage RLS:** Policies restrict object access to `auth.uid()::text = (storage.foldername(name))[1]`.
- **Short-lived signed URLs:** `backend/src/controllers/customer.controller.ts` mints expiring signed URLs with a **5-minute TTL** (`SIGNED_DOCUMENT_URL_TTL_SECONDS = 60 * 5`).
- **Tenant path guard:** `isTenantOwnedStoragePath` rejects cross-tenant storage paths on document add/get; `GET /api/customers/:id/documents` verifies customer ownership first and returns `404` for foreign IDs.
- **Audit trail:** Document views and deletions write `document_view` / `document_delete` records to `public.audit_logs` (never logging raw signed URLs).

## 3. Audit Logs (`public.audit_logs`)

- Migration: `supabase/migrations/20261228_audit_logs.sql` (applied to production).
- Service-role only (`rls_enabled = true`, `0` client policies).
- Allowed actions: `workspace_export`, `document_view`, `document_delete`, `account_delete`.
- Service (`backend/src/services/audit.service.ts`) is best-effort and never throws or logs secrets/raw URLs.

## 4. Workspace Data Export (`GET /api/auth/export?format=json|csv`)

- **Scope:** Authenticated tenant only (`requireTenantId(req)`); **blocked with `403`** in demo mode.
- **Included data:** `assets`, `customers`, `bookings`, `payments` (ledger), and `invoices` metadata (`backend/src/services/export.service.ts`). Excludes binary files in `customer-documents` and Supabase Auth credentials.
- **Sanitization:** Strips `share_token` from exported bookings; CSV output uses RFC-4180 quoting with spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
- **UI:** Available under **Profile → Export Workspace Data** (`Export JSON` / `Export CSV`), hidden in demo mode.
- **Audit:** Logs `workspace_export` in `public.audit_logs`.

## 5. Account / Workspace Deletion (`DELETE /api/auth/account`)

- Requires explicit confirmation in the Profile UI.
- Removes the tenant's files from `customer-documents`, writes an `account_delete` audit log entry, and removes tenant records/auth user.
- For backup/restore implications, see [backup-restore-runbook.md](./backup-restore-runbook.md).

## 6. Pending Owner Decisions Before Paid Launch

- Custom domain & verified support email
- India trademark / company-name clearance (note existing `rentive.ai` collision)
- Legal entity name, registered address, and GSTIN
- Governing law & jurisdiction for Terms of Service
- CA confirmation of SAC code (if any) and GST invoice format
- Legal review of Privacy Policy, Terms, breach-notification process, and retention periods
