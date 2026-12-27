-- =============================================================================
-- Rentive Migration: Immutable GST & Shop Invoice Snapshot on Bookings (Idempotent)
-- Snapshots tax_type, shop_state, shop_gstin, shop_name, shop_address,
-- customer_state, and tax_mode onto bookings at creation so later shop-profile
-- / GSTIN / state / tax-rate edits NEVER mutate or rewrite historical invoices.
-- Safe to re-run: backfills ONLY rows missing snapshot fields.
-- Deploy order: migration -> backend -> frontend.
-- =============================================================================

-- 1. Add GST & shop invoice snapshot columns (nullable except tax_mode default 'exclusive')
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS tax_type text NULL,
  ADD COLUMN IF NOT EXISTS shop_state text NULL,
  ADD COLUMN IF NOT EXISTS shop_gstin text NULL,
  ADD COLUMN IF NOT EXISTS shop_name text NULL,
  ADD COLUMN IF NOT EXISTS shop_address text NULL,
  ADD COLUMN IF NOT EXISTS customer_state text NULL,
  ADD COLUMN IF NOT EXISTS tax_mode text NOT NULL DEFAULT 'exclusive';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_tax_type_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_tax_type_check
      CHECK (tax_type IS NULL OR tax_type IN ('cgst_sgst', 'igst', 'single', 'none'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_tax_mode_check'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_tax_mode_check
      CHECK (tax_mode IN ('exclusive', 'inclusive'));
  END IF;
END $$;

-- 2. Idempotent best-effort backfill for existing rows (only touches rows with tax_type IS NULL).
--    LIMITATION: For pre-existing rows created before this migration, shop_name,
--    shop_address, shop_state, and shop_gstin are copied from the tenant's CURRENT
--    public.profiles row as best-effort because historical profile revisions were
--    never stored.
--    Tax type rules (never guesses CGST/SGST vs IGST when place_of_supply is missing):
--    - tax_amount <= 0 (or null)                      -> tax_type = 'none'
--    - non-GST tax_name                               -> tax_type = 'single'
--    - both shop_state and place_of_supply known:
--        same canonical state code                    -> tax_type = 'cgst_sgst'
--        different canonical state codes              -> tax_type = 'igst'
--    - legacy taxed row missing place_of_supply/state -> tax_type = 'single'
--      (keeps place_of_supply and customer_state NULL rather than fabricating them)
--    - tax_mode is always 'exclusive' (Rentive adds tax on top of pre-tax total).
WITH cbic_states(code, name) AS (
  VALUES
    ('01', 'Jammu and Kashmir'),
    ('02', 'Himachal Pradesh'),
    ('03', 'Punjab'),
    ('04', 'Chandigarh'),
    ('05', 'Uttarakhand'),
    ('06', 'Haryana'),
    ('07', 'Delhi'),
    ('08', 'Rajasthan'),
    ('09', 'Uttar Pradesh'),
    ('10', 'Bihar'),
    ('11', 'Sikkim'),
    ('12', 'Arunachal Pradesh'),
    ('13', 'Nagaland'),
    ('14', 'Manipur'),
    ('15', 'Mizoram'),
    ('16', 'Tripura'),
    ('17', 'Meghalaya'),
    ('18', 'Assam'),
    ('19', 'West Bengal'),
    ('20', 'Jharkhand'),
    ('21', 'Odisha'),
    ('22', 'Chhattisgarh'),
    ('23', 'Madhya Pradesh'),
    ('24', 'Gujarat'),
    ('26', 'Dadra and Nagar Haveli and Daman and Diu'),
    ('27', 'Maharashtra'),
    ('29', 'Karnataka'),
    ('30', 'Goa'),
    ('31', 'Lakshadweep'),
    ('32', 'Kerala'),
    ('33', 'Tamil Nadu'),
    ('34', 'Puducherry'),
    ('35', 'Andaman and Nicobar Islands'),
    ('36', 'Telangana'),
    ('37', 'Andhra Pradesh'),
    ('38', 'Ladakh')
),
resolved AS (
  SELECT
    b.id,
    b.tax_amount,
    b.tax_name,
    COALESCE(
      NULLIF(btrim(b.shop_state), ''),
      ps.name,
      pg.name
    ) AS resolved_shop_state,
    COALESCE(ps_code.code, pg.code) AS resolved_shop_code,
    NULLIF(btrim(p.tax_id), '') AS resolved_shop_gstin,
    NULLIF(btrim(p.business_name), '') AS resolved_shop_name,
    NULLIF(btrim(p.business_address), '') AS resolved_shop_address,
    COALESCE(
      NULLIF(btrim(b.customer_state), ''),
      pos_s.name
    ) AS resolved_customer_state,
    pos_s.code AS resolved_pos_code
  FROM public.bookings b
  JOIN public.profiles p ON p.id = b.tenant_id
  LEFT JOIN cbic_states ps
    ON ps.code = btrim(p.business_state)
    OR lower(ps.name) = lower(btrim(p.business_state))
  LEFT JOIN cbic_states pg
    ON p.business_state IS NULL
    AND p.tax_id ~ '^[0-9]{2}[A-Za-z0-9]{13}$'
    AND pg.code = left(btrim(p.tax_id), 2)
  LEFT JOIN cbic_states ps_code
    ON ps_code.name = COALESCE(NULLIF(btrim(b.shop_state), ''), ps.name, pg.name)
  LEFT JOIN cbic_states pos_s
    ON pos_s.code = btrim(b.place_of_supply)
    OR lower(pos_s.name) = lower(btrim(b.place_of_supply))
  WHERE b.tax_type IS NULL
)
UPDATE public.bookings b
SET
  shop_state = COALESCE(b.shop_state, r.resolved_shop_state),
  shop_gstin = COALESCE(b.shop_gstin, r.resolved_shop_gstin),
  shop_name = COALESCE(b.shop_name, r.resolved_shop_name),
  shop_address = COALESCE(b.shop_address, r.resolved_shop_address),
  customer_state = COALESCE(b.customer_state, r.resolved_customer_state),
  tax_mode = COALESCE(NULLIF(btrim(b.tax_mode), ''), 'exclusive'),
  tax_type = CASE
    WHEN COALESCE(r.tax_amount, 0) <= 0 THEN 'none'
    WHEN COALESCE(r.tax_name, 'GST') !~* 'gst' THEN 'single'
    WHEN r.resolved_shop_code IS NOT NULL AND r.resolved_pos_code IS NOT NULL THEN
      CASE
        WHEN r.resolved_shop_code = r.resolved_pos_code THEN 'cgst_sgst'
        ELSE 'igst'
      END
    ELSE 'single'
  END
FROM resolved r
WHERE b.id = r.id
  AND b.tax_type IS NULL;

-- 3. Update atomic create RPC (exact same signature as 20261225_gst_invoice_detail.sql)
--    ONLY change: persist tax_type, shop_state, shop_gstin, shop_name, shop_address,
--    customer_state, tax_mode.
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

-- 4. Update atomic update RPC (exact same signature as 20261225_gst_invoice_detail.sql)
--    ONLY change: persist tax_type, shop_state, shop_gstin, shop_name, shop_address,
--    customer_state, tax_mode when present.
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
