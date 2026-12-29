-- =============================================================================
-- Rentive Phase 2A Launch-Gate Migration (DO NOT APPLY WITHOUT OWNER APPROVAL)
-- Covers:
--   B3: Atomic Razorpay subscription activation RPC (row lock + unique payment guard)
--   B7: Subscription payment history table (service-role only, RLS enabled)
--   B8/B10: Expanded audit_logs actions (invoice_token_revoke, invoice_token_regenerate, deletion_dry_run)
--   B11: RLS tightening (TO authenticated, (select auth.uid()), explicit WITH CHECK)
-- Idempotent / safe to re-run.
-- Rollback script: supabase/audit/rollback_20261230_phase2a_launch_gate.sql
-- =============================================================================

-- 1. Subscription payment history table (B7 + B3 uniqueness guard)
CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id text NOT NULL CHECK (plan_id IN ('starter', 'growth', 'business')),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'captured' CHECK (status IN ('captured', 'refunded')),
  razorpay_order_id text NULL,
  razorpay_payment_id text NULL,
  receipt_reference text NULL,
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  paid_at timestamptz NOT NULL DEFAULT now(),
  refunded_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.subscription_payments FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.subscription_payments TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_payments_unique_razorpay_payment_id
  ON public.subscription_payments (razorpay_payment_id)
  WHERE razorpay_payment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_subscription_payments_tenant_paid_at
  ON public.subscription_payments (tenant_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscription_payments_order_id
  ON public.subscription_payments (razorpay_order_id)
  WHERE razorpay_order_id IS NOT NULL;

-- Backfill existing captured subscription row(s) safely (idempotent)
INSERT INTO public.subscription_payments (
  tenant_id,
  plan_id,
  billing_cycle,
  amount_paise,
  currency,
  status,
  razorpay_order_id,
  razorpay_payment_id,
  receipt_reference,
  period_start,
  period_end,
  paid_at
)
SELECT
  s.tenant_id,
  s.plan_id,
  s.billing_cycle,
  s.last_payment_amount_paise,
  COALESCE(s.last_payment_currency, 'INR'),
  CASE WHEN s.last_payment_status = 'refunded' THEN 'refunded' ELSE 'captured' END,
  s.razorpay_order_id,
  s.razorpay_payment_id,
  s.last_receipt_reference,
  COALESCE(s.current_period_start, s.updated_at, now()),
  COALESCE(s.current_period_end, s.updated_at, now()),
  COALESCE(s.current_period_start, s.updated_at, now())
FROM public.subscriptions s
WHERE s.razorpay_payment_id IS NOT NULL
  AND s.last_payment_amount_paise IS NOT NULL
  AND s.last_payment_amount_paise > 0
  AND s.plan_id IN ('starter', 'growth', 'business')
  AND s.billing_cycle IN ('monthly', 'annual')
ON CONFLICT (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL DO NOTHING;

-- 2. Atomic subscription activation RPC (B3)
-- Serializes concurrent payment.captured + order.paid webhooks via row lock (FOR UPDATE)
-- and unique razorpay_payment_id insert into public.subscription_payments.
CREATE OR REPLACE FUNCTION public.activate_subscription_atomic(
  p_tenant_id uuid,
  p_plan_id text,
  p_billing_cycle text,
  p_amount_paise integer,
  p_currency text,
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_receipt_reference text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_notification_title text,
  p_notification_message text,
  p_now timestamptz DEFAULT now()
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_sub public.subscriptions%ROWTYPE;
  v_has_sub boolean := false;
  v_inserted_payment_id uuid;
BEGIN
  IF p_plan_id NOT IN ('starter', 'growth', 'business') THEN
    RAISE EXCEPTION 'Unsupported plan_id: %', p_plan_id USING ERRCODE = '22023';
  END IF;

  IF p_billing_cycle NOT IN ('monthly', 'annual') THEN
    RAISE EXCEPTION 'Unsupported billing_cycle: %', p_billing_cycle USING ERRCODE = '22023';
  END IF;

  IF p_amount_paise IS NULL OR p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'amount_paise must be positive' USING ERRCODE = '22023';
  END IF;

  -- Ensure a subscription row exists, then take a row-level lock to serialize concurrent webhooks.
  INSERT INTO public.subscriptions (tenant_id, plan_id, billing_cycle, status, updated_at)
  VALUES (p_tenant_id, 'trial', 'monthly', 'trialing', p_now)
  ON CONFLICT (tenant_id) DO NOTHING;

  SELECT *
    INTO v_sub
    FROM public.subscriptions
   WHERE tenant_id = p_tenant_id
     FOR UPDATE;
  v_has_sub := FOUND;

  -- Guard 1: already activated with this payment id on subscriptions
  IF v_has_sub
     AND v_sub.status = 'active'
     AND p_razorpay_payment_id IS NOT NULL
     AND v_sub.razorpay_payment_id = p_razorpay_payment_id THEN
    RETURN jsonb_build_object('activated', false, 'duplicate', true);
  END IF;

  -- Guard 2: insert payment history with unique razorpay_payment_id guard
  IF p_razorpay_payment_id IS NOT NULL THEN
    INSERT INTO public.subscription_payments (
      tenant_id,
      plan_id,
      billing_cycle,
      amount_paise,
      currency,
      status,
      razorpay_order_id,
      razorpay_payment_id,
      receipt_reference,
      period_start,
      period_end,
      paid_at
    )
    VALUES (
      p_tenant_id,
      p_plan_id,
      p_billing_cycle,
      p_amount_paise,
      COALESCE(NULLIF(p_currency, ''), 'INR'),
      'captured',
      p_razorpay_order_id,
      p_razorpay_payment_id,
      p_receipt_reference,
      p_period_start,
      p_period_end,
      p_now
    )
    ON CONFLICT (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL DO NOTHING
    RETURNING id INTO v_inserted_payment_id;

    IF v_inserted_payment_id IS NULL THEN
      RETURN jsonb_build_object('activated', false, 'duplicate', true);
    END IF;
  ELSE
    INSERT INTO public.subscription_payments (
      tenant_id,
      plan_id,
      billing_cycle,
      amount_paise,
      currency,
      status,
      razorpay_order_id,
      razorpay_payment_id,
      receipt_reference,
      period_start,
      period_end,
      paid_at
    )
    VALUES (
      p_tenant_id,
      p_plan_id,
      p_billing_cycle,
      p_amount_paise,
      COALESCE(NULLIF(p_currency, ''), 'INR'),
      'captured',
      p_razorpay_order_id,
      NULL,
      p_receipt_reference,
      p_period_start,
      p_period_end,
      p_now
    )
    RETURNING id INTO v_inserted_payment_id;
  END IF;

  -- Recompute period start/end inside lock when an active subscription exists
  UPDATE public.subscriptions
     SET plan_id = p_plan_id,
         billing_cycle = p_billing_cycle,
         status = 'active',
         current_period_start = p_period_start,
         current_period_end = p_period_end,
         razorpay_order_id = p_razorpay_order_id,
         razorpay_payment_id = p_razorpay_payment_id,
         last_payment_amount_paise = p_amount_paise,
         last_payment_currency = COALESCE(NULLIF(p_currency, ''), 'INR'),
         last_receipt_reference = p_receipt_reference,
         pending_order_id = NULL,
         pending_plan_id = NULL,
         pending_billing_cycle = NULL,
         pending_amount_paise = NULL,
         pending_receipt_reference = NULL,
         last_payment_status = 'captured',
         last_payment_error = NULL,
         last_payment_failed_at = NULL,
         updated_at = p_now
   WHERE tenant_id = p_tenant_id;

  -- Insert notification exactly once inside the same transaction
  INSERT INTO public.notifications (
    tenant_id,
    title,
    message,
    type,
    link,
    is_read
  )
  VALUES (
    p_tenant_id,
    p_notification_title,
    p_notification_message,
    'success',
    '/profile',
    false
  );

  RETURN jsonb_build_object(
    'activated', true,
    'duplicate', false,
    'payment_record_id', v_inserted_payment_id
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.activate_subscription_atomic(
  uuid, text, text, integer, text, text, text, text, timestamptz, timestamptz, text, text, timestamptz
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_subscription_atomic(
  uuid, text, text, integer, text, text, text, text, timestamptz, timestamptz, text, text, timestamptz
) TO service_role;

-- 3. Expand audit_logs allowed actions (B8/B10)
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
    'deletion_dry_run'
  ));

-- 4. RLS Policy Hardening (B11): TO authenticated, (select auth.uid()), explicit WITH CHECK
-- customer_documents
DROP POLICY IF EXISTS "Tenants can manage their own customer documents" ON public.customer_documents;
CREATE POLICY "Tenants can manage their own customer documents"
  ON public.customer_documents
  FOR ALL
  TO authenticated
  USING (tenant_id = (SELECT auth.uid()))
  WITH CHECK (tenant_id = (SELECT auth.uid()));

-- notifications
DROP POLICY IF EXISTS "Users can view their own notifications" ON public.notifications;
CREATE POLICY "Users can view their own notifications"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (tenant_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can update their own notifications" ON public.notifications;
CREATE POLICY "Users can update their own notifications"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (tenant_id = (SELECT auth.uid()))
  WITH CHECK (tenant_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can delete their own notifications" ON public.notifications;
CREATE POLICY "Users can delete their own notifications"
  ON public.notifications
  FOR DELETE
  TO authenticated
  USING (tenant_id = (SELECT auth.uid()));

-- profiles
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));
