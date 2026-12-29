# 30-Day Post-Expiry Deletion Runbook (Manual Review Only)

**Status:** Auto-deletion is **DISABLED**. Rentive currently uses a **read-only dry-run report** plus explicit owner-approved manual deletion.

> **Policy Alignment:** Matches `PrivacyPolicy`, `TermsOfService`, `RefundPolicy`, `PricingSection`, and FAQ: *"After trial or prepaid plan expiry, account data is retained for 30 days so you can export or reactivate, then deleted or anonymised following manual review, unless required longer by legal, tax, security, or dispute obligations."*

## 1. Monthly Review Cadence

Run on the 1st of every month (owner / operator):

### Step 1 — Run the Dry-Run Report (Read-Only)
```bash
curl -sS -X POST "https://<BACKEND_HOST>/api/deletion/dry-run" \
  -H "x-cron-secret: <CRON_SECRET>" | jq .
```

The endpoint:
- Requires constant-time verified `x-cron-secret`.
- Excludes all `is_demo = true` workspaces.
- Lists accounts whose trial or prepaid plan expired **≥ 30 days ago**.
- Writes a `deletion_dry_run` entry to `public.audit_logs`.
- **Never modifies or deletes any row or storage object.**

### Step 2 — Check Legal / Tax / Dispute Holds
For each `tenantId` in `candidates`:
- Check if the account has an open billing dispute, refund investigation, or legal hold.
- Check if the owner requested an extension or reactivated via a manual payment.
- Skip any account with an active hold.

### Step 3 — Send Final Notice Email (Optional Grace Courtesy)
If emailing before deletion, give 7 days to export data via **Settings → Security & Data → Export Workspace Data** (`GET /api/auth/export?format=json|csv`) or renew.

### Step 4 — Execute Deletion (Only After Explicit Owner Approval)
Preferred order (mirrors `DELETE /api/auth/account` in `backend/src/controllers/auth.controller.ts`):
1. Confirm a clean Supabase backup exists (see `docs/backup-restore-runbook.md`).
2. Delete binary objects in `customer-documents/<tenantId>/*` (and tenant folders in `assets`, `categories`, `avatars`).
3. Record an `account_delete` row in `public.audit_logs` (no customer PII, counts only).
4. Delete `notifications`, `maintenance_logs`, `payments`, `booking_assets`, `bookings`, `customer_documents`, `customers`, `assets`, `categories`, `subscriptions`, `profiles` (in FK-safe order).
5. Delete the Supabase Auth user via Dashboard or `auth.admin.deleteUser(tenantId)`.
6. Note: Retain `billing_webhook_events` / `subscription_payments` records as required by tax/accounting law (FK `billing_webhook_events.tenant_id` is `ON DELETE SET NULL`; consider anonymizing/archiving if deleting a paying tenant).

## 2. Never Auto-Enable Without
- Written owner sign-off after verifying backups + restore drill.
- Confirmation of statutory GST/tax record retention period from CA/legal counsel.
