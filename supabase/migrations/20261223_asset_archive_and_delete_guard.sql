-- =============================================================================
-- Rentive Ticket 3 Migration: Asset Archive Status & Deletion Guard Trigger
-- Target project: yphomtxxjzkdyynqnurd
-- Idempotent: safe to re-run
-- =============================================================================

-- 1. Constrain public.assets.status to include 'Archived'
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.assets'::regclass
      AND conname = 'assets_status_check'
  ) THEN
    ALTER TABLE public.assets
      ADD CONSTRAINT assets_status_check
      CHECK (status IN ('Available', 'Rented', 'Maintenance', 'Archived'));
  END IF;
END $$;

-- 2. Prevent deleting an asset referenced by any non-cancelled booking or open maintenance ticket
CREATE OR REPLACE FUNCTION public.prevent_asset_delete_with_active_refs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking_id uuid;
  v_booking_status text;
  v_maint_id uuid;
  v_maint_status text;
BEGIN
  SELECT b.id, b.status
    INTO v_booking_id, v_booking_status
    FROM public.booking_assets ba
    JOIN public.bookings b ON b.id = ba.booking_id
   WHERE ba.asset_id = OLD.id
     AND b.status <> 'Cancelled'
   ORDER BY b.created_at DESC NULLS LAST
   LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Cannot delete asset "%" because it is linked to booking #% (%). Archive it instead.',
      OLD.name,
      upper(left(v_booking_id::text, 8)),
      v_booking_status
      USING ERRCODE = '23503';
  END IF;

  SELECT ml.id, coalesce(ml.status, 'Pending')
    INTO v_maint_id, v_maint_status
    FROM public.maintenance_logs ml
   WHERE ml.asset_id = OLD.id
     AND coalesce(ml.status, 'Pending') <> 'Completed'
   ORDER BY ml.date DESC NULLS LAST
   LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Cannot delete asset "%" because it has an open maintenance ticket (%). Complete it or archive the asset instead.',
      OLD.name,
      v_maint_status
      USING ERRCODE = '23503';
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_assets_prevent_delete_with_refs ON public.assets;
CREATE TRIGGER trg_assets_prevent_delete_with_refs
  BEFORE DELETE ON public.assets
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_asset_delete_with_active_refs();
