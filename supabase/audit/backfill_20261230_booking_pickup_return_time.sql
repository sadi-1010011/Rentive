-- =============================================================================
-- GATED BACKFILL SCRIPT — DO NOT RUN UNTIL BACKEND+FRONTEND DEPLOY & SIGN-OFF!
-- Target: public.bookings non-demo rows where pickup_at IS NULL
--
-- Owner-approved rules (Gate A):
--   1. 18:30:00Z rows (old midnight-IST) -> Asia/Kolkata calendar date at 12:00 PM IST.
--      Example: 2026-09-21T18:30:00Z -> 2026-09-22 12:00 PM IST (2026-09-22T06:30:00Z).
--   2. 12:00:00Z rows -> UTC calendar date at 12:00 PM in resolved booking_timezone.
--   3. Profiles with timezone = 'PST' stay UNTOUCHED ('PST'). Only 'IST' is normalized
--      to 'Asia/Kolkata'. Legacy bookings on non-IANA profiles receive explicit fallback
--      booking_timezone = 'Asia/Kolkata'.
--   4. Demo rows (is_demo = true) are SKIPPED here — refresh them via demo re-seed after deploy.
--   5. Legacy same-day rows (end_date = start_date) keep is_legacy_migrated = true and
--      pricing_days_snapshot = inclusive days. NEVER repriced.
--   6. totals / GST / ledger / invoice snapshots remain byte-for-byte unchanged.
--
-- Backup table retention:
--   public._backup_bookings_before_time_migration has RLS enabled + all public/anon/
--   authenticated privileges revoked. Keep for 30 days post-verification, then drop
--   explicitly via: DROP TABLE IF EXISTS public._backup_bookings_before_time_migration;
-- =============================================================================

-- 0. Create locked-down backup snapshot (idempotent; only creates if absent)
CREATE TABLE IF NOT EXISTS public._backup_bookings_before_time_migration AS
SELECT
  id,
  tenant_id,
  start_date,
  end_date,
  total_amount,
  subtotal,
  discount,
  tax_amount,
  tax_rate,
  tax_name,
  tax_type,
  now() AS backed_up_at
FROM public.bookings;

CREATE TABLE IF NOT EXISTS public._backup_payments_before_time_migration AS
SELECT
  id,
  booking_id,
  tenant_id,
  amount,
  kind,
  direction,
  paid_at,
  now() AS backed_up_at
FROM public.payments;

ALTER TABLE public._backup_bookings_before_time_migration ENABLE ROW LEVEL SECURITY;
ALTER TABLE public._backup_payments_before_time_migration ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public._backup_bookings_before_time_migration FROM public, anon, authenticated;
REVOKE ALL ON TABLE public._backup_payments_before_time_migration FROM public, anon, authenticated;
GRANT SELECT ON TABLE public._backup_bookings_before_time_migration TO service_role;
GRANT SELECT ON TABLE public._backup_payments_before_time_migration TO service_role;

-- 1. Pre-backfill baseline hashes & sums (record in migration report)
SELECT
  'BEFORE_BOOKINGS' AS check_name,
  COUNT(*) AS row_count,
  COALESCE(SUM(total_amount), 0) AS sum_total,
  COALESCE(SUM(subtotal), 0) AS sum_subtotal,
  COALESCE(SUM(discount), 0) AS sum_discount,
  COALESCE(SUM(tax_amount), 0) AS sum_tax,
  md5(COALESCE(string_agg(
    id::text || '|' || COALESCE(total_amount::text, '') || '|' ||
    COALESCE(subtotal::text, '') || '|' || COALESCE(discount::text, '') || '|' ||
    COALESCE(tax_amount::text, '') || '|' || COALESCE(tax_rate::text, '') || '|' ||
    COALESCE(tax_name, '') || '|' || COALESCE(tax_type, ''),
    ',' ORDER BY id
  ), '')) AS row_hash
FROM public.bookings;

SELECT
  'BEFORE_PAYMENTS' AS check_name,
  COUNT(*) AS row_count,
  COALESCE(SUM(amount * COALESCE(direction, 1)), 0) AS signed_sum_amount,
  md5(COALESCE(string_agg(
    id::text || '|' || booking_id::text || '|' || amount::text || '|' ||
    kind || '|' || COALESCE(direction::text, '1'),
    ',' ORDER BY id
  ), '')) AS row_hash
FROM public.payments;

-- 2. Normalize ONLY 'IST' -> 'Asia/Kolkata' on public.profiles.
--    Leave 'PST' and any other non-IANA abbreviations UNTOUCHED so Settings prompts owner.
UPDATE public.profiles
SET timezone = 'Asia/Kolkata',
    updated_at = now()
WHERE timezone = 'IST';

-- 3. Idempotent backfill for non-demo bookings WHERE pickup_at IS NULL
WITH resolved AS (
  SELECT
    b.id,
    b.start_date,
    b.end_date,
    p.timezone AS raw_profile_tz,
    CASE
      WHEN p.timezone = 'IST' THEN 'Asia/Kolkata'
      WHEN p.timezone IS NOT NULL AND EXISTS (
        SELECT 1 FROM pg_timezone_names tz WHERE tz.name = p.timezone
      ) THEN p.timezone
      ELSE 'Asia/Kolkata'
    END AS tz,
    (EXTRACT(HOUR FROM (b.start_date AT TIME ZONE 'UTC')) = 12
      AND EXTRACT(MINUTE FROM (b.start_date AT TIME ZONE 'UTC')) = 0
      AND EXTRACT(SECOND FROM (b.start_date AT TIME ZONE 'UTC')) = 0
      AND EXTRACT(HOUR FROM (b.end_date AT TIME ZONE 'UTC')) = 12
      AND EXTRACT(MINUTE FROM (b.end_date AT TIME ZONE 'UTC')) = 0
      AND EXTRACT(SECOND FROM (b.end_date AT TIME ZONE 'UTC')) = 0) AS both_noon_utc
  FROM public.bookings b
  LEFT JOIN public.profiles p ON p.id = b.tenant_id
  WHERE b.pickup_at IS NULL
    AND COALESCE(p.is_demo, false) = false
),
mapped AS (
  SELECT
    id,
    tz,
    CASE
      WHEN both_noon_utc THEN
        (((start_date AT TIME ZONE 'UTC')::date::text || ' 12:00:00')::timestamp AT TIME ZONE tz)
      ELSE
        -- 18:30:00Z rows (midnight IST) -> Asia/Kolkata calendar date at 12:00 PM IST
        (((start_date AT TIME ZONE tz)::date::text || ' 12:00:00')::timestamp AT TIME ZONE tz)
    END AS new_pickup_at,
    CASE
      WHEN both_noon_utc THEN
        (((end_date AT TIME ZONE 'UTC')::date::text || ' 12:00:00')::timestamp AT TIME ZONE tz)
      ELSE
        (((end_date AT TIME ZONE tz)::date::text || ' 12:00:00')::timestamp AT TIME ZONE tz)
    END AS new_return_at,
    CASE
      WHEN both_noon_utc THEN
        GREATEST(1, ((end_date AT TIME ZONE 'UTC')::date - (start_date AT TIME ZONE 'UTC')::date) + 1)
      ELSE
        GREATEST(1, ((end_date AT TIME ZONE tz)::date - (start_date AT TIME ZONE tz)::date) + 1)
    END AS inclusive_days
  FROM resolved
)
UPDATE public.bookings b
SET
  pickup_at = m.new_pickup_at,
  return_at = m.new_return_at,
  booking_timezone = m.tz,
  is_legacy_migrated = true,
  pricing_days_snapshot = m.inclusive_days
FROM mapped m
WHERE b.id = m.id
  AND b.pickup_at IS NULL;

-- 4. Post-backfill migration counts (migrated / skipped / ambiguous)
SELECT
  COUNT(*) AS total_bookings,
  COUNT(*) FILTER (WHERE is_legacy_migrated = true AND pickup_at IS NOT NULL) AS migrated_legacy_rows,
  COUNT(*) FILTER (WHERE COALESCE(p.is_demo, false) = true) AS skipped_demo_rows,
  COUNT(*) FILTER (WHERE COALESCE(p.is_demo, false) = false AND pickup_at IS NULL) AS remaining_null_non_demo,
  COUNT(*) FILTER (WHERE p.timezone IS NOT NULL AND p.timezone <> 'Asia/Kolkata'
    AND NOT EXISTS (SELECT 1 FROM pg_timezone_names tz WHERE tz.name = p.timezone)) AS rows_on_non_iana_profile,
  COUNT(*) FILTER (WHERE b.is_legacy_migrated = true AND b.pickup_at = b.return_at) AS legacy_same_day_rows
FROM public.bookings b
LEFT JOIN public.profiles p ON p.id = b.tenant_id;

-- 5. Post-backfill zero-drift verification (MUST match BEFORE_* hashes & sums identically)
SELECT
  'AFTER_BOOKINGS' AS check_name,
  COUNT(*) AS row_count,
  COALESCE(SUM(total_amount), 0) AS sum_total,
  COALESCE(SUM(subtotal), 0) AS sum_subtotal,
  COALESCE(SUM(discount), 0) AS sum_discount,
  COALESCE(SUM(tax_amount), 0) AS sum_tax,
  md5(COALESCE(string_agg(
    id::text || '|' || COALESCE(total_amount::text, '') || '|' ||
    COALESCE(subtotal::text, '') || '|' || COALESCE(discount::text, '') || '|' ||
    COALESCE(tax_amount::text, '') || '|' || COALESCE(tax_rate::text, '') || '|' ||
    COALESCE(tax_name, '') || '|' || COALESCE(tax_type, ''),
    ',' ORDER BY id
  ), '')) AS row_hash
FROM public.bookings;

SELECT
  'AFTER_PAYMENTS' AS check_name,
  COUNT(*) AS row_count,
  COALESCE(SUM(amount * COALESCE(direction, 1)), 0) AS signed_sum_amount,
  md5(COALESCE(string_agg(
    id::text || '|' || booking_id::text || '|' || amount::text || '|' ||
    kind || '|' || COALESCE(direction::text, '1'),
    ',' ORDER BY id
  ), '')) AS row_hash
FROM public.payments;

SELECT
  COUNT(*) AS booking_drifted_rows
FROM public.bookings b
JOIN public._backup_bookings_before_time_migration bk ON bk.id = b.id
WHERE
  b.total_amount IS DISTINCT FROM bk.total_amount
  OR b.subtotal IS DISTINCT FROM bk.subtotal
  OR b.discount IS DISTINCT FROM bk.discount
  OR b.tax_amount IS DISTINCT FROM bk.tax_amount
  OR b.tax_rate IS DISTINCT FROM bk.tax_rate
  OR b.tax_name IS DISTINCT FROM bk.tax_name
  OR b.tax_type IS DISTINCT FROM bk.tax_type;

SELECT
  COUNT(*) AS payment_drifted_rows
FROM public.payments py
FULL OUTER JOIN public._backup_payments_before_time_migration bk ON bk.id = py.id
WHERE
  py.id IS NULL
  OR bk.id IS NULL
  OR py.amount IS DISTINCT FROM bk.amount
  OR py.kind IS DISTINCT FROM bk.kind
  OR py.direction IS DISTINCT FROM bk.direction;
