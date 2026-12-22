-- Read-only audit report for bookings carrying legacy damage_fee ledger rows.
-- No data is modified; review each booking manually before posting a settlement.

SELECT
  b.tenant_id,
  b.id AS booking_id,
  c.name AS customer_name,
  b.status AS booking_status,
  b.start_date,
  b.end_date,
  s.rent_charged,
  s.late_fees,
  s.damage_fees,
  s.total_charged,
  s.payments_collected,
  s.deposit_held,
  s.deposit_applied,
  s.deposit_refunded,
  s.deposit_balance AS deposit_refundable,
  s.amount_due,
  LEAST(s.damage_fees, s.deposit_balance, s.amount_due) AS max_damage_settlement_from_deposit
FROM public.bookings b
JOIN public.booking_ledger_summary s
  ON s.booking_id = b.id
 AND s.tenant_id = b.tenant_id
LEFT JOIN public.customers c
  ON c.id = b.customer_id
WHERE s.damage_fees > 0
ORDER BY b.tenant_id, b.created_at DESC;
