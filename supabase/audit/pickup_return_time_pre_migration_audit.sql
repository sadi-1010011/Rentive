-- =============================================================================
-- Read-Only Pre-Migration Audit: Pickup & Return Time on Bookings
-- Safe to run anytime: SELECT-only, makes ZERO modifications.
-- Run in Supabase SQL Editor before applying the Phase 2 migration/backfill.
-- =============================================================================

-- 1. Bookings timestamp shape breakdown
WITH classified AS (
  SELECT
    b.id,
    b.tenant_id,
    b.status,
    b.start_date,
    b.end_date,
    b.total_amount,
    p.timezone AS profile_timezone,
    p.is_demo,
    (EXTRACT(HOUR FROM (b.start_date AT TIME ZONE 'UTC')) = 12
      AND EXTRACT(MINUTE FROM (b.start_date AT TIME ZONE 'UTC')) = 0
      AND EXTRACT(SECOND FROM (b.start_date AT TIME ZONE 'UTC')) = 0) AS start_is_noon_utc,
    (EXTRACT(HOUR FROM (b.end_date AT TIME ZONE 'UTC')) = 12
      AND EXTRACT(MINUTE FROM (b.end_date AT TIME ZONE 'UTC')) = 0
      AND EXTRACT(SECOND FROM (b.end_date AT TIME ZONE 'UTC')) = 0) AS end_is_noon_utc,
    (b.end_date < b.start_date) AS end_before_start,
    (b.end_date = b.start_date) AS end_equals_start
  FROM public.bookings b
  LEFT JOIN public.profiles p ON p.id = b.tenant_id
)
SELECT
  COUNT(*) AS total_bookings,
  COUNT(*) FILTER (WHERE start_is_noon_utc AND end_is_noon_utc) AS both_noon_utc,
  COUNT(*) FILTER (WHERE NOT (start_is_noon_utc AND end_is_noon_utc)) AS non_noon_rows,
  COUNT(*) FILTER (WHERE start_is_noon_utc <> end_is_noon_utc) AS mixed_noon_and_non_noon,
  COUNT(*) FILTER (WHERE end_before_start) AS end_before_start_rows,
  COUNT(*) FILTER (WHERE end_equals_start) AS end_equals_start_rows,
  COUNT(*) FILTER (WHERE is_demo = true) AS demo_bookings,
  COUNT(*) FILTER (WHERE is_demo IS DISTINCT FROM true) AS non_demo_bookings
FROM classified;

-- 2. Distinct profiles.timezone values (flagging ambiguous non-IANA abbreviations)
SELECT
  COALESCE(timezone, '<NULL>') AS profile_timezone,
  COUNT(*) AS profile_count,
  COUNT(*) FILTER (WHERE is_demo = true) AS demo_count,
  CASE
    WHEN timezone IS NULL THEN 'NULL -> default Asia/Kolkata'
    WHEN timezone = 'Asia/Kolkata' THEN 'IANA OK'
    WHEN timezone = 'IST' THEN 'Normalize IST -> Asia/Kolkata'
    ELSE 'AMBIGUOUS / NON-IANA -> FLAG FOR OWNER'
  END AS migration_classification
FROM public.profiles
GROUP BY timezone
ORDER BY profile_count DESC;

-- 3. Detail of any ambiguous / non-noon / inverted rows (max 50)
SELECT
  b.id,
  b.tenant_id,
  p.is_demo,
  p.timezone AS profile_timezone,
  b.status,
  b.start_date,
  b.end_date,
  to_char(b.start_date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS start_utc,
  to_char(b.end_date AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS end_utc,
  b.total_amount,
  CASE
    WHEN b.end_date < b.start_date THEN 'end_before_start'
    WHEN b.end_date = b.start_date THEN 'end_equals_start'
    WHEN (EXTRACT(HOUR FROM (b.start_date AT TIME ZONE 'UTC')) = 12
      AND EXTRACT(MINUTE FROM (b.start_date AT TIME ZONE 'UTC')) = 0)
      <> (EXTRACT(HOUR FROM (b.end_date AT TIME ZONE 'UTC')) = 12
      AND EXTRACT(MINUTE FROM (b.end_date AT TIME ZONE 'UTC')) = 0) THEN 'mixed_noon'
    ELSE 'non_noon_both'
  END AS reason
FROM public.bookings b
LEFT JOIN public.profiles p ON p.id = b.tenant_id
WHERE
  b.end_date <= b.start_date
  OR NOT (
    EXTRACT(HOUR FROM (b.start_date AT TIME ZONE 'UTC')) = 12
    AND EXTRACT(MINUTE FROM (b.start_date AT TIME ZONE 'UTC')) = 0
    AND EXTRACT(HOUR FROM (b.end_date AT TIME ZONE 'UTC')) = 12
    AND EXTRACT(MINUTE FROM (b.end_date AT TIME ZONE 'UTC')) = 0
  )
ORDER BY b.created_at DESC
LIMIT 50;

-- 4. Maintenance logs summary (date-only blocks)
SELECT
  COUNT(*) AS total_maintenance_logs,
  COUNT(*) FILTER (WHERE status <> 'Completed' OR status IS NULL) AS pending_maintenance_logs,
  COUNT(*) FILTER (WHERE status = 'Completed') AS completed_maintenance_logs
FROM public.maintenance_logs;
