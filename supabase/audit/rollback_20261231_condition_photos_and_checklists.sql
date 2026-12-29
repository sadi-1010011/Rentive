-- =============================================================================
-- Rollback for Rentive Step 1 Migration: 20261231_condition_photos_and_checklists.sql
-- WARNING: Drops condition photos, checklists, payment photo links, and quarantine
-- metadata columns. Existing bookings, assets, payments, GST, and maintenance
-- logs are preserved.
-- =============================================================================

-- 1. Restore audit_logs_action_check constraint (only if no new audit rows exist, or delete them first)
DELETE FROM public.audit_logs
WHERE action IN (
  'condition_photo_view',
  'condition_photo_delete',
  'asset_quarantine',
  'asset_quarantine_clear'
);

ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_action_check;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_action_check
  CHECK (action IN (
    'workspace_export',
    'document_view',
    'document_delete',
    'account_delete',
    'invoice_token_revoke',
    'invoice_token_regenerate',
    'deletion_dry_run'
  ));

-- 2. Remove quarantine metadata columns from public.assets
DROP INDEX IF EXISTS public.idx_assets_quarantined;

ALTER TABLE public.assets
  DROP COLUMN IF EXISTS quarantine_maintenance_log_id,
  DROP COLUMN IF EXISTS quarantine_condition_event_id,
  DROP COLUMN IF EXISTS quarantine_booking_id,
  DROP COLUMN IF EXISTS quarantine_reason,
  DROP COLUMN IF EXISTS quarantined_at;

-- 3. Drop junction table, triggers, and condition tables
DROP TABLE IF EXISTS public.condition_photo_payment_links;

DROP TRIGGER IF EXISTS trg_condition_photos_prevent_linked_delete ON public.booking_condition_photos;
DROP FUNCTION IF EXISTS public.prevent_linked_condition_photo_delete();

DROP TRIGGER IF EXISTS trg_condition_photos_enforce_quota ON public.booking_condition_photos;
DROP FUNCTION IF EXISTS public.enforce_condition_photo_quota();

DROP TABLE IF EXISTS public.booking_condition_photos;
DROP TABLE IF EXISTS public.booking_condition_events;

-- 4. Remove checklist_template column from public.categories
ALTER TABLE public.categories
  DROP CONSTRAINT IF EXISTS categories_checklist_template_check,
  DROP COLUMN IF EXISTS checklist_template;

-- 5. Drop Storage RLS policies for condition-photos
DROP POLICY IF EXISTS "rentive_condition_photos_select" ON storage.objects;
DROP POLICY IF EXISTS "rentive_condition_photos_insert" ON storage.objects;
DROP POLICY IF EXISTS "rentive_condition_photos_update" ON storage.objects;
DROP POLICY IF EXISTS "rentive_condition_photos_delete" ON storage.objects;

-- NOTE: Storage bucket objects must be emptied before deleting the bucket row.
-- DELETE FROM storage.objects WHERE bucket_id = 'condition-photos';
-- DELETE FROM storage.buckets WHERE id = 'condition-photos';
