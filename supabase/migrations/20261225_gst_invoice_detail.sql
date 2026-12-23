-- =============================================================================
-- Rentive Migration: GST Invoice Detail (Idempotent)
-- Adds configurable shop state, SAC code, business invoice email on profiles,
-- and place_of_supply snapshot on bookings.
-- Safe to re-run without altering existing rows or failing.
-- Deploy order: migration first -> backend -> frontend.
-- =============================================================================

-- 1. Add nullable GST/invoice profile fields (no hard-coded SAC default)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS business_state text NULL,
  ADD COLUMN IF NOT EXISTS sac_code text NULL,
  ADD COLUMN IF NOT EXISTS business_email text NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_sac_code_digits_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_sac_code_digits_check
      CHECK (sac_code IS NULL OR sac_code ~ '^[0-9]{1,10}$');
  END IF;
END $$;

-- 2. Add nullable place_of_supply snapshot column on bookings
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS place_of_supply text NULL;

-- 3. Update atomic create RPC (exact same signature as 20261224_handover_return_timestamps.sql)
--    ONLY change: persist place_of_supply.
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
BEGIN
  INSERT INTO public.bookings (
    tenant_id,
    customer_id,
    start_date,
    end_date,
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
    place_of_supply
  )
  VALUES (
    v_tenant_id,
    (p_booking->>'customer_id')::uuid,
    (p_booking->>'start_date')::timestamptz,
    (p_booking->>'end_date')::timestamptz,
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
    NULLIF(btrim(p_booking->>'place_of_supply'), '')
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
         OR v_booking.start_date <= date_trunc('day', now()) + interval '1 day' - interval '1 millisecond'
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

-- 4. Update atomic update RPC (exact same signature as 20261224_handover_return_timestamps.sql)
--    ONLY change: persist place_of_supply when present in p_updates.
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
BEGIN
  UPDATE public.bookings
  SET
    customer_id = CASE WHEN p_updates ? 'customer_id' THEN (p_updates->>'customer_id')::uuid ELSE customer_id END,
    start_date = CASE WHEN p_updates ? 'start_date' THEN (p_updates->>'start_date')::timestamptz ELSE start_date END,
    end_date = CASE WHEN p_updates ? 'end_date' THEN (p_updates->>'end_date')::timestamptz ELSE end_date END,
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
