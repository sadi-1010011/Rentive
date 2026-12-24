# Rentive Backup & Restore Runbook

Last updated: 25 December 2026  
Scope: Primary production database & object storage (`Supabase` project `restive`, ref `yphomtxxjzkdyynqnurd`, PostgreSQL 17.6, region `ap-northeast-1`).

> **Honesty note:** Do **not** advertise automated backups, PITR, or recovery-time guarantees publicly until the owner confirms the active Supabase plan settings and completes a restore drill below.

## 1. What Needs to Be Backed Up

| Asset | Provider / Location | Current State |
| --- | --- | --- |
| **PostgreSQL database** (`profiles`, `assets`, `categories`, `customers`, `customer_documents`, `bookings`, `booking_assets`, `payments`, `maintenance_logs`, `notifications`, `subscriptions`, `billing_webhook_events`, `audit_logs`, `waitlist_leads`, `contact_inquiries`) | Supabase (`yphomtxxjzkdyynqnurd`) | **Provider setting needs owner confirmation** (Daily backups / PITR depend on active Supabase plan tier). |
| **Auth users** (`auth.users`) | Supabase Auth | Included in Supabase project backups (not in `public` SQL dumps alone). |
| **Customer ID documents & uploaded images** (`customer-documents` private bucket, `assets`, `categories`, `avatars` buckets) | Supabase Storage | **GAP — Not automatically backed up with SQL dumps.** Separate object-storage backup/replication is not yet configured. |
| **Schema & migrations** | Git repo (`supabase/migrations/`) | Version-controlled in Git. |
| **Backend & frontend code** | Git repo + hosting provider | Version-controlled in Git. |

## 2. Backup Frequency & Retention

- **Supabase automated backups:** *Unverified — owner must check* **Supabase Dashboard → Project `restive` → Database → Backups** and record:
  - Plan tier (Free / Pro / Team): `____________________`
  - Scheduled daily backups enabled? (Yes / No): `____________________`
  - Retention window (e.g. 7 days / 14 days / 30 days): `____________________`
  - Point-in-Time Recovery (PITR) enabled? (Yes / No): `____________________`
- **Owner-level logical export (optional safety net):** Individual workspace owners can download JSON/CSV snapshots anytime from **Profile → Export Workspace Data** (`GET /api/auth/export?format=json|csv`). This excludes `customer-documents` binary files and auth credentials.

## 3. Restore Steps (Database)

1. **Freeze writes:** Inform operators / temporarily pause backend traffic or enable maintenance mode before restoring.
2. **Select restore point:** In **Supabase Dashboard → Project `restive` → Database → Backups**, choose the latest clean daily backup (or PITR timestamp if enabled).
3. **Restore to a NEW staging/test project first** whenever possible (never test directly on production):
   - Verify table row counts (`profiles`, `bookings`, `payments`, `subscriptions`).
   - Verify `billing_webhook_events` and `audit_logs` exist and have RLS enabled.
   - Verify ledger reconciliation on a sample booking (`rent_charge`, `rent_credit`, `deposit_hold`, `deposit_applied`, `deposit_refund`).
4. **Apply any pending migrations** from `supabase/migrations/` in chronological order.
5. **Storage verification:** Confirm `customer-documents` remains `public = false` and RLS policies match `storage.foldername(name)[1] = auth.uid()::text`.
6. **Resume traffic & smoke test:** Login, view bookings/invoices, verify subscription status, verify signed ID document URLs load and expire after 5 minutes.

## 4. Logical Backup via CLI (If Scheduled Backups Unavailable)

```bash
# Run only from a secure machine; never commit dumps or credentials to Git.
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > rentive-public-$(date +%F).dump
```

Store encrypted dumps off-machine with strict access control (dumps contain customer phone numbers, emails, and booking/payment history).

## 5. Restore Drill Log

| Drill Date | Scope Tested | Result | Gaps Found / Notes |
| --- | --- | --- | --- |
| *Not yet performed* | — | **PENDING (Explicit Gap)** | Schedule first restore drill into a non-production Supabase project before public launch. |

## 6. Incident / Breach Basics (Owner Actions)

- Restrict access / rotate compromised credentials immediately (Supabase service key, Razorpay keys/webhook secret, demo token secret, cron secret).
- Review `public.audit_logs` and `public.billing_webhook_events` for unexpected exports, document views/deletes, or webhook failures.
- Contact affected customers / authorities as advised by qualified legal counsel (this runbook is not legal advice).
