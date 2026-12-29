-- =============================================================================
-- Rentive Step 1 Migration: Condition Photos, Checklists & Damage Quarantine
-- Target project: yphomtxxjzkdyynqnurd (owner applies to production)
-- Rollback script: supabase/audit/rollback_20261231_condition_photos_and_checklists.sql
-- Idempotent: safe to re-run
-- Scope lock: strictly additive; zero money/ledger/GST/booking-time/pricing/RPC changes.
-- =============================================================================

-- 1. Private Storage Bucket for Condition Photos (5 MB max, images only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'condition-photos',
  'condition-photos',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS for condition-photos: strict <auth.uid()>/ prefix + demo write block
DROP POLICY IF EXISTS "rentive_condition_photos_select" ON storage.objects;
CREATE POLICY "rentive_condition_photos_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'condition-photos'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "rentive_condition_photos_insert" ON storage.objects;
CREATE POLICY "rentive_condition_photos_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'condition-photos'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true
    )
  );

DROP POLICY IF EXISTS "rentive_condition_photos_update" ON storage.objects;
CREATE POLICY "rentive_condition_photos_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'condition-photos'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true
    )
  )
  WITH CHECK (
    bucket_id = 'condition-photos'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true
    )
  );

DROP POLICY IF EXISTS "rentive_condition_photos_delete" ON storage.objects;
CREATE POLICY "rentive_condition_photos_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'condition-photos'
    AND (SELECT auth.uid())::text = (storage.foldername(name))[1]
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true
    )
  );

-- 2. Editable checklist template per category (NULL falls back to built-in defaults)
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS checklist_template jsonb NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.categories'::regclass
      AND conname = 'categories_checklist_template_check'
  ) THEN
    ALTER TABLE public.categories
      ADD CONSTRAINT categories_checklist_template_check
      CHECK (
        checklist_template IS NULL
        OR (
          jsonb_typeof(checklist_template) = 'array'
          AND jsonb_array_length(checklist_template) <= 30
        )
      );
  END IF;
END $$;

-- 3. Condition events (one handover + one return record per booking + asset)
CREATE TABLE IF NOT EXISTS public.booking_condition_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('handover', 'return')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid NOT NULL,
  notes text NULL,
  has_damage boolean NOT NULL DEFAULT false,
  has_missing boolean NOT NULL DEFAULT false,
  quarantine_requested boolean NOT NULL DEFAULT false,
  locked_at timestamptz NULL,
  checklist_snapshot jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(checklist_snapshot) = 'array' AND jsonb_array_length(checklist_snapshot) <= 30),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT booking_condition_events_unique UNIQUE (booking_id, asset_id, event_type)
);

CREATE INDEX IF NOT EXISTS idx_condition_events_tenant_booking
  ON public.booking_condition_events (tenant_id, booking_id);

CREATE INDEX IF NOT EXISTS idx_condition_events_tenant_asset_recorded
  ON public.booking_condition_events (tenant_id, asset_id, recorded_at DESC);

-- 4. Condition photos (supports pending rows so max-6 quota & retry-idempotency are atomic)
CREATE TABLE IF NOT EXISTS public.booking_condition_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  condition_event_id uuid NOT NULL REFERENCES public.booking_condition_events(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('handover', 'return')),
  storage_path text NOT NULL UNIQUE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes integer NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0 AND file_size_bytes <= 5242880),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready')),
  caption text NULL,
  uploaded_by uuid NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT booking_condition_photos_ready_size_check
    CHECK (status = 'pending' OR file_size_bytes > 0)
);

CREATE INDEX IF NOT EXISTS idx_condition_photos_tenant_booking_event
  ON public.booking_condition_photos (tenant_id, booking_id, event_type);

CREATE INDEX IF NOT EXISTS idx_condition_photos_tenant_asset_uploaded
  ON public.booking_condition_photos (tenant_id, asset_id, uploaded_at DESC);

CREATE INDEX IF NOT EXISTS idx_condition_photos_event
  ON public.booking_condition_photos (condition_event_id);

CREATE INDEX IF NOT EXISTS idx_condition_photos_pending_cleanup
  ON public.booking_condition_photos (status, created_at)
  WHERE status = 'pending';

-- Trigger: enforce max 6 photos (pending + ready combined) per (booking_id, asset_id, event_type)
CREATE OR REPLACE FUNCTION public.enforce_condition_photo_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
  v_lock_key bigint;
BEGIN
  v_lock_key := hashtext(NEW.booking_id::text || ':' || NEW.asset_id::text || ':' || NEW.event_type);
  PERFORM pg_advisory_xact_lock(v_lock_key);

  SELECT count(*) INTO v_count
  FROM public.booking_condition_photos
  WHERE booking_id = NEW.booking_id
    AND asset_id = NEW.asset_id
    AND event_type = NEW.event_type;

  IF v_count >= 6 THEN
    RAISE EXCEPTION 'Maximum of 6 condition photos allowed per asset per % event.', NEW.event_type
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_condition_photos_enforce_quota ON public.booking_condition_photos;
CREATE TRIGGER trg_condition_photos_enforce_quota
  BEFORE INSERT ON public.booking_condition_photos
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_condition_photo_quota();

-- 5. Junction table linking damage_fee payments to condition photos (zero changes to payments table/RPCs)
CREATE TABLE IF NOT EXISTS public.condition_photo_payment_links (
  tenant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  condition_photo_id uuid NOT NULL REFERENCES public.booking_condition_photos(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (payment_id, condition_photo_id)
);

CREATE INDEX IF NOT EXISTS idx_condition_photo_payment_links_tenant_photo
  ON public.condition_photo_payment_links (tenant_id, condition_photo_id);

CREATE INDEX IF NOT EXISTS idx_condition_photo_payment_links_tenant_payment
  ON public.condition_photo_payment_links (tenant_id, payment_id);

-- Guard trigger: block deleting a photo linked to any damage_fee payment
-- (Account deletion & demo reset remove junction rows explicitly before photos.)
CREATE OR REPLACE FUNCTION public.prevent_linked_condition_photo_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.condition_photo_payment_links l
    WHERE l.condition_photo_id = OLD.id
  ) THEN
    RAISE EXCEPTION 'Cannot delete a condition photo linked to a damage fee payment.'
      USING ERRCODE = '23503';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_condition_photos_prevent_linked_delete ON public.booking_condition_photos;
CREATE TRIGGER trg_condition_photos_prevent_linked_delete
  BEFORE DELETE ON public.booking_condition_photos
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_linked_condition_photo_delete();

-- 6. Additive Quarantine Metadata on public.assets (Option A: reuses status = 'Maintenance')
ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS quarantined_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS quarantine_reason text NULL,
  ADD COLUMN IF NOT EXISTS quarantine_booking_id uuid NULL REFERENCES public.bookings(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS quarantine_condition_event_id uuid NULL REFERENCES public.booking_condition_events(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS quarantine_maintenance_log_id uuid NULL REFERENCES public.maintenance_logs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_assets_quarantined
  ON public.assets (tenant_id)
  WHERE quarantined_at IS NOT NULL;

-- 7. Row Level Security (strict tenant scope + explicit demo write denial)
ALTER TABLE public.booking_condition_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_condition_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.condition_photo_payment_links ENABLE ROW LEVEL SECURITY;

-- booking_condition_events policies
DROP POLICY IF EXISTS "Tenants can read their own condition events" ON public.booking_condition_events;
CREATE POLICY "Tenants can read their own condition events"
  ON public.booking_condition_events FOR SELECT TO authenticated
  USING (tenant_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Tenants can insert their own condition events" ON public.booking_condition_events;
CREATE POLICY "Tenants can insert their own condition events"
  ON public.booking_condition_events FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

DROP POLICY IF EXISTS "Tenants can update their own condition events" ON public.booking_condition_events;
CREATE POLICY "Tenants can update their own condition events"
  ON public.booking_condition_events FOR UPDATE TO authenticated
  USING (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  )
  WITH CHECK (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

DROP POLICY IF EXISTS "Tenants can delete their own condition events" ON public.booking_condition_events;
CREATE POLICY "Tenants can delete their own condition events"
  ON public.booking_condition_events FOR DELETE TO authenticated
  USING (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

-- booking_condition_photos policies
DROP POLICY IF EXISTS "Tenants can read their own condition photos" ON public.booking_condition_photos;
CREATE POLICY "Tenants can read their own condition photos"
  ON public.booking_condition_photos FOR SELECT TO authenticated
  USING (tenant_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Tenants can insert their own condition photos" ON public.booking_condition_photos;
CREATE POLICY "Tenants can insert their own condition photos"
  ON public.booking_condition_photos FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

DROP POLICY IF EXISTS "Tenants can update their own condition photos" ON public.booking_condition_photos;
CREATE POLICY "Tenants can update their own condition photos"
  ON public.booking_condition_photos FOR UPDATE TO authenticated
  USING (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  )
  WITH CHECK (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

DROP POLICY IF EXISTS "Tenants can delete their own condition photos" ON public.booking_condition_photos;
CREATE POLICY "Tenants can delete their own condition photos"
  ON public.booking_condition_photos FOR DELETE TO authenticated
  USING (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

-- condition_photo_payment_links policies
DROP POLICY IF EXISTS "Tenants can read their own condition photo payment links" ON public.condition_photo_payment_links;
CREATE POLICY "Tenants can read their own condition photo payment links"
  ON public.condition_photo_payment_links FOR SELECT TO authenticated
  USING (tenant_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Tenants can insert their own condition photo payment links" ON public.condition_photo_payment_links;
CREATE POLICY "Tenants can insert their own condition photo payment links"
  ON public.condition_photo_payment_links FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

DROP POLICY IF EXISTS "Tenants can delete their own condition photo payment links" ON public.condition_photo_payment_links;
CREATE POLICY "Tenants can delete their own condition photo payment links"
  ON public.condition_photo_payment_links FOR DELETE TO authenticated
  USING (
    tenant_id = (SELECT auth.uid())
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.is_demo = true)
  );

-- 8. Expand audit_logs allowed actions (additive)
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
    'deletion_dry_run',
    'condition_photo_view',
    'condition_photo_delete',
    'asset_quarantine',
    'asset_quarantine_clear'
  ));
