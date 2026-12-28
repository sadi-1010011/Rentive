-- =============================================================================
-- Rentive Migration (Gate A/B): Pickup & Return Time Columns & RPCs (Additive)
-- Idempotent & backward-compatible with older frontend/backend bundles.
--
-- Deploy order:
--   1. THIS additive schema migration (no existing rows modified or repriced)
--   2. Backend (dual-read/dual-write pickup_at/return_at + start_date/end_date)
--   3. Frontend (date+time UI, shop-TZ formatting, IANA timezone picker)
--   4. Separate backfill script (ONLY after Gate A owner approval of counts!)
--      -> supabase/audit/backfill_20261230_booking_pickup_return_time.sql
--
-- Rollback:
--   -> supabase/audit/rollback_20261230_booking_pickup_return_time.sql
-- =============================================================================

-- 1. Add additive columns to public.bookings (nullable during transition so
--    older bundles inserting only start_date/end_date continue to succeed).
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS pickup_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS return_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS booking_timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS is_legacy_migrated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pricing_days_snapshot integer NULL;

-- 2. Add optional scheduled timestamp window columns to public.maintenance_logs.
--    When NULL, pending maintenance_logs.date is treated as a full-day block
--    in the shop timezone.
ALTER TABLE public.maintenance_logs
  ADD COLUMN IF NOT EXISTS scheduled_start_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS scheduled_end_at timestamptz NULL;

-- 3. Indexes for fast exact-datetime overlap checks (per-tenant & active maint)
CREATE INDEX IF NOT EXISTS idx_bookings_tenant_pickup_return
  ON public.bookings (tenant_id, pickup_at, return_at)
  WHERE status NOT IN ('Completed', 'Cancelled', 'Draft');

CREATE INDEX IF NOT EXISTS idx_maintenance_logs_asset_schedule
  ON public.maintenance_logs (asset_id, scheduled_start_at, scheduled_end_at)
  WHERE status IS DISTINCT FROM 'Completed';

-- 4. Constraints (idempotent, legacy-safe)
--    a) Return must be strictly after pickup for all non-legacy bookings.
--       Legacy migrated same-day bookings (12:00 PM -> 12:00 PM) set
--       is_legacy_migrated = true so their times and totals stay untouched.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_return_after_pickup_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_return_after_pickup_check
      CHECK (
        pickup_at IS NULL
        OR return_at IS NULL
        OR is_legacy_migrated = true
        OR return_at > pickup_at
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_pricing_days_snapshot_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_pricing_days_snapshot_check
      CHECK (pricing_days_snapshot IS NULL OR pricing_days_snapshot >= 1);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'maintenance_logs_schedule_range_check'
  ) THEN
    ALTER TABLE public.maintenance_logs
      ADD CONSTRAINT maintenance_logs_schedule_range_check
      CHECK (
        scheduled_start_at IS NULL
        OR scheduled_end_at IS NULL
        OR scheduled_end_at > scheduled_start_at
      );
  END IF;
END $$;

-- 5. Enforce booking_timezone immutability once a booking has been created
--    (pickup_at populated). Changing shop profile timezone later must NEVER
--    rewrite historical bookings or invoices.
CREATE OR REPLACE FUNCTION public.prevent_booking_timezone_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF OLD.pickup_at IS NOT NULL
     AND NEW.booking_timezone IS DISTINCT FROM OLD.booking_timezone THEN
    RAISE EXCEPTION 'booking_timezone is immutable after booking creation'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bookings_immutable_timezone ON public.bookings;
CREATE TRIGGER trg_bookings_immutable_timezone
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_booking_timezone_change();

-- 6. Helper function: shop-timezone end-of-day UTC instant (safe fallback to Asia/Kolkata)
CREATE OR REPLACE FUNCTION public.shop_end_of_today_utc(p_tz text)
RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_tz text := COALESCE(NULLIF(btrim(p_tz), ''), 'Asia/Kolkata');
  v_is_valid boolean;
BEGIN
  SELECT EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = v_tz) INTO v_is_valid;
  IF NOT v_is_valid THEN
    v_tz := 'Asia/Kolkata';
  END IF;
  RETURN (
    (date_trunc('day', now() AT TIME ZONE v_tz) + interval '1 day' - interval '1 millisecond')
    AT TIME ZONE v_tz
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.shop_end_of_today_utc(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shop_end_of_today_utc(text) TO service_role;

-- 7. Update atomic create RPC (same signature as 20261229_gst_snapshot_immutable.sql)
--    Dual-writes pickup_at/return_at AND mirrors start_date/end_date.
--    Uses shop-timezone end-of-day for initial 'Rented' asset status sync.
CREATE OR REPLACE FUNCTION public.create_booking_atomic(
  p_booking jsonb,
  p_asset_ids uuid[],
  p_initial_ledger jsonb DEFAULT '[]'::jsonb
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_tenant_id uuid := (p_booking->>'tenant_id')::uuid;
  v_asset_id uuid;
  v_entry jsonb;
  v_pickup_at timestamptz := COALESCE(
    NULLIF(p_booking->>'pickup_at', '')::timestamptz,
    NULLIF(p_booking->>'start_date', '')::timestamptz
  );
  v_return_at timestamptz := COALESCE(
    NULLIF(p_booking->>'return_at', '')::timestamptz,
    NULLIF(p_booking->>'end_date', '')::timestamptz
  );
  v_tz text := COALESCE(NULLIF(btrim(p_booking->>'booking_timezone'), ''), 'Asia/Kolkata');
BEGIN
  INSERT INTO public.bookings (
    tenant_id,
    customer_id,
    start_date,
    end_date,
    pickup_at,
    return_at,
    booking_timezone,
    is_legacy_migrated,
    pricing_days_snapshot,
    status,
    total_amount,
    delivery_type,
    insurance_type,
    subtotal,
    discount,
    tax_amount,
    tax_rate,
    tax_name,
    advance_paid,
    security_deposit,
    notes,
    payment_method,
    discount_type,
    discount_value,
    actual_handover_at,
    actual_return_at,
    place_of_supply,
    tax_type,
    shop_state,
    shop_gstin,
    shop_name,
    shop_address,
    customer_state,
    tax_mode
  )
  VALUES (
    v_tenant_id,
    (p_booking->>'customer_id')::uuid,
    v_pickup_at,
    v_return_at,
    v_pickup_at,
    v_return_at,
    v_tz,
    COALESCE((p_booking->>'is_legacy_migrated')::boolean, false),
    NULLIF(p_booking->>'pricing_days_snapshot', '')::integer,
    COALESCE(p_booking->>'status', 'Ready for Pickup'),
    COALESCE((p_booking->>'total_amount')::numeric, 0),
    p_booking->>'delivery_type',
    p_booking->>'insurance_type',
    (p_booking->>'subtotal')::numeric,
    (p_booking->>'discount')::numeric,
    COALESCE((p_booking->>'tax_amount')::numeric, 0),
    COALESCE((p_booking->>'tax_rate')::numeric, 0),
    p_booking->>'tax_name',
    (p_booking->>'advance_paid')::numeric,
    (p_booking->>'security_deposit')::numeric,
    p_booking->>'notes',
    p_booking->>'payment_method',
    p_booking->>'discount_type',
    (p_booking->>'discount_value')::numeric,
    NULLIF(p_booking->>'actual_handover_at', '')::timestamptz,
    NULLIF(p_booking->>'actual_return_at', '')::timestamptz,
    NULLIF(btrim(p_booking->>'place_of_supply'), ''),
    NULLIF(btrim(p_booking->>'tax_type'), ''),
    NULLIF(btrim(p_booking->>'shop_state'), ''),
    NULLIF(btrim(p_booking->>'shop_gstin'), ''),
    NULLIF(btrim(p_booking->>'shop_name'), ''),
    NULLIF(btrim(p_booking->>'shop_address'), ''),
    NULLIF(btrim(p_booking->>'customer_state'), ''),
    COALESCE(NULLIF(btrim(p_booking->>'tax_mode'), ''), 'exclusive')
  )
  RETURNING * INTO v_booking;

  IF array_length(p_asset_ids, 1) > 0 THEN
    FOREACH v_asset_id IN ARRAY p_asset_ids LOOP
      INSERT INTO public.booking_assets (booking_id, asset_id)
      VALUES (v_booking.id, v_asset_id);
    END LOOP;

    IF v_booking.status IN ('Active', 'Out for Delivery')
       AND (
         v_booking.actual_handover_at IS NOT NULL
         OR v_booking.pickup_at <= public.shop_end_of_today_utc(v_booking.booking_timezone)
       ) THEN
      UPDATE public.assets
      SET status = 'Rented', updated_at = now()
      WHERE id = ANY(p_asset_ids)
        AND tenant_id = v_tenant_id
        AND status NOT IN ('Maintenance', 'Archived');
    END IF;
  END IF;

  IF jsonb_typeof(COALESCE(p_initial_ledger, '[]'::jsonb)) = 'array' THEN
    FOR v_entry IN SELECT value FROM jsonb_array_elements(COALESCE(p_initial_ledger, '[]'::jsonb))
    LOOP
      IF COALESCE((v_entry->>'amount')::numeric, 0) > 0 THEN
        INSERT INTO public.payments (
          tenant_id,
          booking_id,
          amount,
          kind,
          direction,
          reversal_of,
          method,
          paid_at,
          note
        )
        VALUES (
          v_tenant_id,
          v_booking.id,
          ROUND((v_entry->>'amount')::numeric, 2),
          v_entry->>'kind',
          1,
          NULL,
          COALESCE(NULLIF(btrim(v_entry->>'method'), ''), 'Cash'),
          COALESCE((v_entry->>'paid_at')::timestamptz, now()),
          NULLIF(btrim(v_entry->>'note'), '')
        );
      END IF;
    END LOOP;
  END IF;

  RETURN v_booking;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_booking_atomic(jsonb, uuid[], jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_booking_atomic(jsonb, uuid[], jsonb) TO service_role;

-- 8. Update atomic update RPC (same signature as 20261229_gst_snapshot_immutable.sql)
--    Mirrors pickup_at <-> start_date and return_at <-> end_date; never mutates
--    booking_timezone (also enforced by trigger).
CREATE OR REPLACE FUNCTION public.update_booking_atomic(
  p_booking_id uuid,
  p_tenant_id uuid,
  p_updates jsonb,
  p_replace_assets boolean,
  p_asset_ids uuid[],
  p_ledger_entries jsonb DEFAULT '[]'::jsonb
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_booking public.bookings;
  v_asset_id uuid;
  v_entry jsonb;
  v_has_pickup boolean := (p_updates ? 'pickup_at') OR (p_updates ? 'start_date');
  v_has_return boolean := (p_updates ? 'return_at') OR (p_updates ? 'end_date');
  v_next_pickup timestamptz := CASE
    WHEN p_updates ? 'pickup_at' THEN NULLIF(p_updates->>'pickup_at', '')::timestamptz
    WHEN p_updates ? 'start_date' THEN NULLIF(p_updates->>'start_date', '')::timestamptz
    ELSE NULL
  END;
  v_next_return timestamptz := CASE
    WHEN p_updates ? 'return_at' THEN NULLIF(p_updates->>'return_at', '')::timestamptz
    WHEN p_updates ? 'end_date' THEN NULLIF(p_updates->>'end_date', '')::timestamptz
    ELSE NULL
  END;
BEGIN
  UPDATE public.bookings
  SET
    customer_id = CASE WHEN p_updates ? 'customer_id' THEN (p_updates->>'customer_id')::uuid ELSE customer_id END,
    start_date = CASE WHEN v_has_pickup THEN v_next_pickup ELSE start_date END,
    end_date = CASE WHEN v_has_return THEN v_next_return ELSE end_date END,
    pickup_at = CASE WHEN v_has_pickup THEN v_next_pickup ELSE pickup_at END,
    return_at = CASE WHEN v_has_return THEN v_next_return ELSE return_at END,
    is_legacy_migrated = CASE WHEN p_updates ? 'is_legacy_migrated' THEN (p_updates->>'is_legacy_migrated')::boolean ELSE is_legacy_migrated END,
    pricing_days_snapshot = CASE WHEN p_updates ? 'pricing_days_snapshot' THEN NULLIF(p_updates->>'pricing_days_snapshot', '')::integer ELSE pricing_days_snapshot END,
    status = CASE WHEN p_updates ? 'status' THEN p_updates->>'status' ELSE status END,
    total_amount = CASE WHEN p_updates ? 'total_amount' THEN (p_updates->>'total_amount')::numeric ELSE total_amount END,
    delivery_type = CASE WHEN p_updates ? 'delivery_type' THEN p_updates->>'delivery_type' ELSE delivery_type END,
    insurance_type = CASE WHEN p_updates ? 'insurance_type' THEN p_updates->>'insurance_type' ELSE insurance_type END,
    subtotal = CASE WHEN p_updates ? 'subtotal' THEN (p_updates->>'subtotal')::numeric ELSE subtotal END,
    discount = CASE WHEN p_updates ? 'discount' THEN (p_updates->>'discount')::numeric ELSE discount END,
    tax_amount = CASE WHEN p_updates ? 'tax_amount' THEN (p_updates->>'tax_amount')::numeric ELSE tax_amount END,
    tax_rate = CASE WHEN p_updates ? 'tax_rate' THEN (p_updates->>'tax_rate')::numeric ELSE tax_rate END,
    tax_name = CASE WHEN p_updates ? 'tax_name' THEN p_updates->>'tax_name' ELSE tax_name END,
    advance_paid = CASE WHEN p_updates ? 'advance_paid' THEN (p_updates->>'advance_paid')::numeric ELSE advance_paid END,
    security_deposit = CASE WHEN p_updates ? 'security_deposit' THEN (p_updates->>'security_deposit')::numeric ELSE security_deposit END,
    notes = CASE WHEN p_updates ? 'notes' THEN p_updates->>'notes' ELSE notes END,
    payment_method = CASE WHEN p_updates ? 'payment_method' THEN p_updates->>'payment_method' ELSE payment_method END,
    discount_type = CASE WHEN p_updates ? 'discount_type' THEN p_updates->>'discount_type' ELSE discount_type END,
    discount_value = CASE WHEN p_updates ? 'discount_value' THEN (p_updates->>'discount_value')::numeric ELSE discount_value END,
    actual_handover_at = CASE WHEN p_updates ? 'actual_handover_at' THEN NULLIF(p_updates->>'actual_handover_at', '')::timestamptz ELSE actual_handover_at END,
    actual_return_at = CASE WHEN p_updates ? 'actual_return_at' THEN NULLIF(p_updates->>'actual_return_at', '')::timestamptz ELSE actual_return_at END,
    place_of_supply = CASE WHEN p_updates ? 'place_of_supply' THEN NULLIF(btrim(p_updates->>'place_of_supply'), '') ELSE place_of_supply END,
    tax_type = CASE WHEN p_updates ? 'tax_type' THEN NULLIF(btrim(p_updates->>'tax_type'), '') ELSE tax_type END,
    shop_state = CASE WHEN p_updates ? 'shop_state' THEN NULLIF(btrim(p_updates->>'shop_state'), '') ELSE shop_state END,
    shop_gstin = CASE WHEN p_updates ? 'shop_gstin' THEN NULLIF(btrim(p_updates->>'shop_gstin'), '') ELSE shop_gstin END,
    shop_name = CASE WHEN p_updates ? 'shop_name' THEN NULLIF(btrim(p_updates->>'shop_name'), '') ELSE shop_name END,
    shop_address = CASE WHEN p_updates ? 'shop_address' THEN NULLIF(btrim(p_updates->>'shop_address'), '') ELSE shop_address END,
    customer_state = CASE WHEN p_updates ? 'customer_state' THEN NULLIF(btrim(p_updates->>'customer_state'), '') ELSE customer_state END,
    tax_mode = CASE WHEN p_updates ? 'tax_mode' THEN COALESCE(NULLIF(btrim(p_updates->>'tax_mode'), ''), 'exclusive') ELSE tax_mode END,
    updated_at = now()
  WHERE id = p_booking_id
    AND tenant_id = p_tenant_id
  RETURNING * INTO v_booking;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found' USING ERRCODE = 'P0002';
  END IF;

  IF p_replace_assets THEN
    DELETE FROM public.booking_assets WHERE booking_id = p_booking_id;
    IF array_length(p_asset_ids, 1) > 0 THEN
      FOREACH v_asset_id IN ARRAY p_asset_ids LOOP
        INSERT INTO public.booking_assets (booking_id, asset_id)
        VALUES (p_booking_id, v_asset_id);
      END LOOP;
    END IF;
  END IF;

  IF jsonb_typeof(COALESCE(p_ledger_entries, '[]'::jsonb)) = 'array' THEN
    FOR v_entry IN SELECT value FROM jsonb_array_elements(COALESCE(p_ledger_entries, '[]'::jsonb))
    LOOP
      IF COALESCE((v_entry->>'amount')::numeric, 0) > 0 THEN
        INSERT INTO public.payments (
          tenant_id,
          booking_id,
          amount,
          kind,
          direction,
          reversal_of,
          method,
          paid_at,
          note
        )
        VALUES (
          p_tenant_id,
          p_booking_id,
          ROUND((v_entry->>'amount')::numeric, 2),
          v_entry->>'kind',
          1,
          NULL,
          COALESCE(NULLIF(btrim(v_entry->>'method'), ''), 'System'),
          COALESCE((v_entry->>'paid_at')::timestamptz, now()),
          NULLIF(btrim(v_entry->>'note'), '')
        );
      END IF;
    END LOOP;
  END IF;

  RETURN v_booking;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_booking_atomic(uuid, uuid, jsonb, boolean, uuid[], jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_booking_atomic(uuid, uuid, jsonb, boolean, uuid[], jsonb) TO service_role;
