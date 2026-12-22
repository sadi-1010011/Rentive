-- =============================================================================
-- Rentive Phase 1 Migration: Payment Ledger as Single Source of Truth (Expand)
-- Idempotent: safe to re-run without inserting duplicate rows or failing.
-- Does NOT drop or alter legacy booking total columns (deferred to Phase 5).
-- =============================================================================

-- 1. Extend public.payments.kind CHECK constraint idempotently
DO $$
DECLARE
  v_has_expanded_constraint boolean;
  v_conname text;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.payments'::regclass
      AND contype = 'c'
      AND conname = 'payments_kind_check'
      AND pg_get_constraintdef(oid) LIKE '%rent_charge%'
      AND pg_get_constraintdef(oid) LIKE '%rent_credit%'
      AND pg_get_constraintdef(oid) LIKE '%deposit_applied%'
  ) INTO v_has_expanded_constraint;

  IF NOT v_has_expanded_constraint THEN
    FOR v_conname IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.payments'::regclass
        AND contype = 'c'
        AND pg_get_constraintdef(oid) ILIKE '%kind%'
    LOOP
      EXECUTE format('ALTER TABLE public.payments DROP CONSTRAINT %I', v_conname);
    END LOOP;

    ALTER TABLE public.payments
      ADD CONSTRAINT payments_kind_check
      CHECK (
        kind IN (
          'rent_charge',
          'rent_credit',
          'advance',
          'balance',
          'deposit_hold',
          'deposit_refund',
          'deposit_applied',
          'damage_fee',
          'late_fee'
        )
      );
  END IF;
END $$;

-- 2. Add append-only reversal columns, CHECK constraints, unique partial index,
--    and integrity trigger blocking reversals-of-reversals at the DB layer
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS direction smallint NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS reversal_of uuid NULL REFERENCES public.payments(id) ON DELETE RESTRICT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.payments'::regclass
      AND conname = 'payments_direction_check'
  ) THEN
    ALTER TABLE public.payments
      ADD CONSTRAINT payments_direction_check
      CHECK (direction IN (1, -1));
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.payments'::regclass
      AND conname = 'payments_reversal_link_check'
  ) THEN
    ALTER TABLE public.payments
      ADD CONSTRAINT payments_reversal_link_check
      CHECK (
        (direction = -1 AND reversal_of IS NOT NULL AND reversal_of <> id)
        OR (direction = 1 AND reversal_of IS NULL)
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_reversal_of_unique
  ON public.payments (reversal_of)
  WHERE reversal_of IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_payment_reversal_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_parent public.payments;
BEGIN
  IF NEW.reversal_of IS NOT NULL THEN
    SELECT *
    INTO v_parent
    FROM public.payments
    WHERE id = NEW.reversal_of;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced payment entry % not found', NEW.reversal_of
        USING ERRCODE = '23503';
    END IF;

    IF v_parent.direction <> 1 THEN
      RAISE EXCEPTION 'Cannot reverse a reversal entry (%).', NEW.reversal_of
        USING ERRCODE = '23514';
    END IF;

    IF v_parent.tenant_id <> NEW.tenant_id OR v_parent.booking_id <> NEW.booking_id THEN
      RAISE EXCEPTION 'Reversal must belong to the same tenant and booking as the original entry.'
        USING ERRCODE = '23514';
    END IF;

    IF v_parent.kind <> NEW.kind OR v_parent.amount <> NEW.amount THEN
      RAISE EXCEPTION 'Reversal kind and amount must match the original entry.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_reversal_integrity ON public.payments;
CREATE TRIGGER trg_payments_reversal_integrity
  BEFORE INSERT OR UPDATE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_payment_reversal_rules();

-- 3. Composite index for tenant-wide collections / revenue / analytics queries
CREATE INDEX IF NOT EXISTS idx_payments_tenant_kind_paid_at
  ON public.payments (tenant_id, kind, paid_at DESC);

-- 4. Authoritative ledger summary view (security_invoker = true so RLS applies)
CREATE OR REPLACE VIEW public.booking_ledger_summary
WITH (security_invoker = true)
AS
WITH agg AS (
  SELECT
    b.tenant_id,
    b.id AS booking_id,
    ROUND(
      COALESCE(
        SUM(
          CASE
            WHEN p.kind = 'rent_charge' THEN p.amount * p.direction
            WHEN p.kind = 'rent_credit' THEN -p.amount * p.direction
            ELSE 0
          END
        ),
        0
      ),
      2
    ) AS rent_charged,
    ROUND(
      COALESCE(SUM(CASE WHEN p.kind = 'late_fee' THEN p.amount * p.direction ELSE 0 END), 0),
      2
    ) AS late_fees,
    ROUND(
      COALESCE(SUM(CASE WHEN p.kind = 'damage_fee' THEN p.amount * p.direction ELSE 0 END), 0),
      2
    ) AS damage_fees,
    ROUND(
      COALESCE(
        SUM(CASE WHEN p.kind IN ('advance', 'balance') THEN p.amount * p.direction ELSE 0 END),
        0
      ),
      2
    ) AS payments_collected,
    ROUND(
      COALESCE(
        SUM(CASE WHEN p.kind = 'deposit_applied' THEN p.amount * p.direction ELSE 0 END),
        0
      ),
      2
    ) AS deposit_applied,
    ROUND(
      COALESCE(SUM(CASE WHEN p.kind = 'deposit_hold' THEN p.amount * p.direction ELSE 0 END), 0),
      2
    ) AS deposit_held,
    ROUND(
      COALESCE(SUM(CASE WHEN p.kind = 'deposit_refund' THEN p.amount * p.direction ELSE 0 END), 0),
      2
    ) AS deposit_refunded
  FROM public.bookings b
  LEFT JOIN public.payments p
    ON p.booking_id = b.id
   AND p.tenant_id = b.tenant_id
  GROUP BY b.tenant_id, b.id
)
SELECT
  tenant_id,
  booking_id,
  rent_charged,
  late_fees,
  damage_fees,
  ROUND(late_fees + damage_fees, 2) AS extra_fees,
  ROUND(rent_charged + late_fees + damage_fees, 2) AS total_charged,
  payments_collected,
  deposit_applied,
  ROUND(payments_collected + deposit_applied, 2) AS collected,
  GREATEST(0, ROUND((rent_charged + late_fees + damage_fees) - (payments_collected + deposit_applied), 2)) AS amount_due,
  GREATEST(0, ROUND((payments_collected + deposit_applied) - (rent_charged + late_fees + damage_fees), 2)) AS overpaid,
  deposit_held,
  deposit_refunded,
  GREATEST(0, ROUND(deposit_held - deposit_refunded - deposit_applied, 2)) AS deposit_balance
FROM agg;

GRANT SELECT ON public.booking_ledger_summary TO authenticated, service_role;

-- 5. Atomic RPC: add a validated ledger entry under a booking row lock
CREATE OR REPLACE FUNCTION public.add_payment_ledger_entry_atomic(
  p_tenant_id uuid,
  p_booking_id uuid,
  p_amount numeric,
  p_kind text,
  p_method text DEFAULT 'Cash',
  p_note text DEFAULT NULL,
  p_paid_at timestamptz DEFAULT now()
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_locked_id uuid;
  v_amount numeric(12, 2);
  v_deposit_balance numeric(12, 2);
  v_amount_due numeric(12, 2);
  v_inserted public.payments;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.'
      USING ERRCODE = '22023';
  END IF;

  v_amount := ROUND(p_amount, 2);

  IF p_kind NOT IN (
    'advance',
    'balance',
    'deposit_hold',
    'deposit_refund',
    'deposit_applied',
    'damage_fee',
    'late_fee'
  ) THEN
    RAISE EXCEPTION 'Unsupported manual ledger entry kind: %', p_kind
      USING ERRCODE = '22023';
  END IF;

  SELECT id
  INTO v_locked_id
  FROM public.bookings
  WHERE id = p_booking_id
    AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_kind IN ('deposit_applied', 'deposit_refund') THEN
    SELECT
      deposit_balance,
      amount_due
    INTO
      v_deposit_balance,
      v_amount_due
    FROM public.booking_ledger_summary
    WHERE tenant_id = p_tenant_id
      AND booking_id = p_booking_id;

    v_deposit_balance := COALESCE(v_deposit_balance, 0);
    v_amount_due := COALESCE(v_amount_due, 0);

    IF v_amount > v_deposit_balance THEN
      RAISE EXCEPTION 'Amount (%) exceeds refundable deposit balance (%)', v_amount, v_deposit_balance
        USING ERRCODE = '22023';
    END IF;

    IF p_kind = 'deposit_applied' AND v_amount > v_amount_due THEN
      RAISE EXCEPTION 'Amount (%) exceeds current balance due (%)', v_amount, v_amount_due
        USING ERRCODE = '22023';
    END IF;
  END IF;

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
    v_amount,
    p_kind,
    1,
    NULL,
    COALESCE(NULLIF(btrim(p_method), ''), 'Cash'),
    COALESCE(p_paid_at, now()),
    NULLIF(btrim(p_note), '')
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.add_payment_ledger_entry_atomic(uuid, uuid, numeric, text, text, text, timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_payment_ledger_entry_atomic(uuid, uuid, numeric, text, text, text, timestamptz) TO service_role;

-- 6. Atomic RPC: append-only reversal of an existing ledger entry
CREATE OR REPLACE FUNCTION public.reverse_payment_ledger_entry_atomic(
  p_tenant_id uuid,
  p_booking_id uuid,
  p_payment_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS public.payments
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_locked_id uuid;
  v_orig public.payments;
  v_deposit_balance numeric(12, 2);
  v_reversal public.payments;
BEGIN
  SELECT id
  INTO v_locked_id
  FROM public.bookings
  WHERE id = p_booking_id
    AND tenant_id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_orig
  FROM public.payments
  WHERE id = p_payment_id
    AND booking_id = p_booking_id
    AND tenant_id = p_tenant_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment entry not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_orig.direction <> 1 THEN
    RAISE EXCEPTION 'Cannot reverse a reversal entry.'
      USING ERRCODE = '23514';
  END IF;

  IF v_orig.kind IN ('rent_charge', 'rent_credit') THEN
    RAISE EXCEPTION 'System charge entries (%) cannot be manually reversed.', v_orig.kind
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.payments WHERE reversal_of = v_orig.id) THEN
    RAISE EXCEPTION 'This payment entry has already been reversed.'
      USING ERRCODE = '23505';
  END IF;

  IF v_orig.kind = 'deposit_hold' THEN
    SELECT deposit_balance
    INTO v_deposit_balance
    FROM public.booking_ledger_summary
    WHERE tenant_id = p_tenant_id
      AND booking_id = p_booking_id;

    v_deposit_balance := COALESCE(v_deposit_balance, 0);
    IF v_deposit_balance < v_orig.amount THEN
      RAISE EXCEPTION 'Cannot reverse deposit hold (%): only % remains unapplied/unrefunded.', v_orig.amount, v_deposit_balance
        USING ERRCODE = '22023';
    END IF;
  END IF;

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
    v_orig.amount,
    v_orig.kind,
    -1,
    v_orig.id,
    v_orig.method,
    now(),
    COALESCE(NULLIF(btrim(p_reason), ''), 'Reversal of ' || v_orig.kind || ' entry')
  )
  RETURNING * INTO v_reversal;

  RETURN v_reversal;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reverse_payment_ledger_entry_atomic(uuid, uuid, uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_payment_ledger_entry_atomic(uuid, uuid, uuid, text) TO service_role;

-- 7. Update atomic booking RPCs to persist initial & delta ledger entries in the same transaction
--    Drop previous signatures first so DEFAULT parameter does not create ambiguous overloads.
DROP FUNCTION IF EXISTS public.create_booking_atomic(jsonb, uuid[]);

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
    discount_value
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
    (p_booking->>'discount_value')::numeric
  )
  RETURNING * INTO v_booking;

  IF array_length(p_asset_ids, 1) > 0 THEN
    FOREACH v_asset_id IN ARRAY p_asset_ids LOOP
      INSERT INTO public.booking_assets (booking_id, asset_id)
      VALUES (v_booking.id, v_asset_id);
    END LOOP;

    IF v_booking.status IN ('Active', 'Out for Delivery')
       AND (v_booking.start_date <= date_trunc('day', now()) + interval '1 day' - interval '1 millisecond') THEN
      UPDATE public.assets
      SET status = 'Rented', updated_at = now()
      WHERE id = ANY(p_asset_ids)
        AND tenant_id = v_tenant_id
        AND status <> 'Maintenance';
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

DROP FUNCTION IF EXISTS public.update_booking_atomic(uuid, uuid, jsonb, boolean, uuid[]);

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

-- 8. Idempotent historical backfill (re-running inserts zero new rows)
--    a) rent_charge for every non-Draft, non-Cancelled booking with total_amount > 0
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
SELECT
  b.tenant_id,
  b.id,
  ROUND(b.total_amount, 2),
  'rent_charge',
  1,
  NULL,
  'System',
  COALESCE(b.created_at, now()),
  'Backfilled rental charge from booking total'
FROM public.bookings b
WHERE b.status NOT IN ('Draft', 'Cancelled')
  AND COALESCE(b.total_amount, 0) > 0
  AND NOT EXISTS (
    SELECT 1
    FROM public.payments p
    WHERE p.booking_id = b.id
      AND p.kind IN ('rent_charge', 'rent_credit')
  );

--    b) advance for every booking with advance_paid > 0 and no existing advance/balance rows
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
SELECT
  b.tenant_id,
  b.id,
  ROUND(b.advance_paid, 2),
  'advance',
  1,
  NULL,
  COALESCE(NULLIF(btrim(b.payment_method), ''), 'Cash'),
  COALESCE(b.created_at, now()),
  'Initial advance recorded at booking creation'
FROM public.bookings b
WHERE COALESCE(b.advance_paid, 0) > 0
  AND NOT EXISTS (
    SELECT 1
    FROM public.payments p
    WHERE p.booking_id = b.id
      AND p.kind IN ('advance', 'balance')
  );

--    c) deposit_hold for every booking with security_deposit > 0 and no existing deposit_hold rows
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
SELECT
  b.tenant_id,
  b.id,
  ROUND(b.security_deposit, 2),
  'deposit_hold',
  1,
  NULL,
  COALESCE(NULLIF(btrim(b.payment_method), ''), 'Cash'),
  COALESCE(b.created_at, now()),
  'Backfilled security deposit hold from booking'
FROM public.bookings b
WHERE COALESCE(b.security_deposit, 0) > 0
  AND NOT EXISTS (
    SELECT 1
    FROM public.payments p
    WHERE p.booking_id = b.id
      AND p.kind = 'deposit_hold'
  );
