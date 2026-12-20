-- Phase B Part 2: Payments Ledger & Tenant Business Logo

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  kind text NOT NULL CHECK (
    kind IN ('advance', 'balance', 'deposit_hold', 'deposit_refund', 'damage_fee', 'late_fee')
  ),
  method text NOT NULL DEFAULT 'Cash',
  paid_at timestamptz NOT NULL DEFAULT now(),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_booking_paid_at
  ON public.payments (booking_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_tenant_paid_at
  ON public.payments (tenant_id, paid_at DESC);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tenants can view own payments" ON public.payments;
CREATE POLICY "Tenants can view own payments"
  ON public.payments
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = tenant_id);

-- Backfill initial advance payments for existing bookings so timelines match historical totals
INSERT INTO public.payments (tenant_id, booking_id, amount, kind, method, paid_at, note)
SELECT
  b.tenant_id,
  b.id,
  b.advance_paid,
  'advance',
  COALESCE(NULLIF(b.payment_method, ''), 'Cash'),
  COALESCE(b.created_at, now()),
  'Initial advance recorded at booking creation'
FROM public.bookings b
WHERE COALESCE(b.advance_paid, 0) > 0
  AND NOT EXISTS (
    SELECT 1 FROM public.payments p WHERE p.booking_id = b.id
  );

-- Add optional business logo URL to profiles for PDF & live shareable invoices
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS logo_url text;
