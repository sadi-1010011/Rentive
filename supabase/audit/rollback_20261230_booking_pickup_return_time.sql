-- =============================================================================
-- Rollback Script for 20261230_booking_pickup_return_time.sql
-- DO NOT run unless reverting the pickup/return time migration!
--
-- Note: Because start_date/end_date remain mirrored and money/GST/ledger columns
-- are never modified, rolling back app code ONLY requires redeploying the
-- previous backend + frontend builds (no DB rollback required).
-- =============================================================================

-- 1. Restore trigger/RPCs to 20261229_gst_snapshot_immutable.sql definitions:
DROP TRIGGER IF EXISTS trg_bookings_immutable_timezone ON public.bookings;
DROP FUNCTION IF EXISTS public.prevent_booking_timezone_change();
DROP FUNCTION IF EXISTS public.shop_end_of_today_utc(text);

-- Re-run sections 3 & 4 of supabase/migrations/20261229_gst_snapshot_immutable.sql
-- to restore create_booking_atomic and update_booking_atomic before dropping columns.

-- 2. Drop new constraints & indexes
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_return_after_pickup_check,
  DROP CONSTRAINT IF EXISTS bookings_pricing_days_snapshot_check;

ALTER TABLE public.maintenance_logs
  DROP CONSTRAINT IF EXISTS maintenance_logs_schedule_range_check;

DROP INDEX IF EXISTS public.idx_bookings_tenant_pickup_return;
DROP INDEX IF EXISTS public.idx_maintenance_logs_asset_schedule;

-- 3. Drop additive columns (only after reverting backend/frontend + RPCs!)
ALTER TABLE public.bookings
  DROP COLUMN IF EXISTS pickup_at,
  DROP COLUMN IF EXISTS return_at,
  DROP COLUMN IF EXISTS booking_timezone,
  DROP COLUMN IF EXISTS is_legacy_migrated,
  DROP COLUMN IF EXISTS pricing_days_snapshot;

ALTER TABLE public.maintenance_logs
  DROP COLUMN IF EXISTS scheduled_start_at,
  DROP COLUMN IF EXISTS scheduled_end_at;

-- 4. Optional: restore backup table check before dropping
-- SELECT COUNT(*) FROM public._backup_bookings_before_time_migration;
-- DROP TABLE IF EXISTS public._backup_bookings_before_time_migration;
