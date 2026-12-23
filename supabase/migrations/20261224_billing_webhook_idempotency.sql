-- Rentive Billing: Razorpay Webhook Idempotency & Payment Status Tracking

-- 1. Webhook events log (service-role only; RLS enabled with no client policies)
create table if not exists public.billing_webhook_events (
  event_key text primary key,
  event_type text not null,
  razorpay_payment_id text null,
  razorpay_order_id text null,
  tenant_id uuid null references public.profiles(id) on delete set null,
  status text not null default 'processing'
    check (status in ('processing', 'processed', 'ignored', 'failed')),
  error_message text null,
  received_at timestamptz not null default now(),
  processed_at timestamptz null
);

alter table public.billing_webhook_events enable row level security;

create index if not exists idx_billing_webhook_events_payment_id
  on public.billing_webhook_events (razorpay_payment_id)
  where razorpay_payment_id is not null;

create index if not exists idx_billing_webhook_events_tenant_id
  on public.billing_webhook_events (tenant_id)
  where tenant_id is not null;

create index if not exists idx_billing_webhook_events_received_at
  on public.billing_webhook_events (received_at desc);

-- 2. Pending checkout metadata & last payment outcome on subscriptions
alter table public.subscriptions
  add column if not exists pending_order_id text null,
  add column if not exists pending_plan_id text null,
  add column if not exists pending_billing_cycle text null,
  add column if not exists pending_amount_paise integer null,
  add column if not exists last_payment_status text null,
  add column if not exists last_payment_error text null,
  add column if not exists last_payment_failed_at timestamptz null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_pending_plan_id_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_pending_plan_id_check
      check (pending_plan_id is null or pending_plan_id in ('starter', 'growth', 'business'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_pending_billing_cycle_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_pending_billing_cycle_check
      check (pending_billing_cycle is null or pending_billing_cycle in ('monthly', 'annual'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_last_payment_status_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_last_payment_status_check
      check (last_payment_status is null or last_payment_status in ('pending', 'captured', 'failed', 'refunded'));
  end if;
end $$;

create index if not exists idx_subscriptions_pending_order_id
  on public.subscriptions (pending_order_id)
  where pending_order_id is not null;

create index if not exists idx_subscriptions_razorpay_payment_id
  on public.subscriptions (razorpay_payment_id)
  where razorpay_payment_id is not null;
