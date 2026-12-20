-- Rentive Phase C: Subscriptions (Razorpay), Waitlist, Contact Inquiries, Shareable Invoice Tokens

-- 1. Subscriptions table (one row per tenant)
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null unique references public.profiles(id) on delete cascade,
  plan_id text not null default 'trial' check (plan_id in ('trial', 'starter', 'growth', 'business')),
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
  status text not null default 'trialing' check (status in ('trialing', 'active', 'past_due', 'cancelled', 'expired')),
  trial_ends_at timestamptz null default (now() + interval '14 days'),
  current_period_end timestamptz null,
  razorpay_customer_id text null,
  razorpay_subscription_id text null,
  razorpay_order_id text null,
  razorpay_payment_id text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
create index if not exists idx_subscriptions_tenant_id on public.subscriptions (tenant_id);
create index if not exists idx_subscriptions_razorpay_order on public.subscriptions (razorpay_order_id);

-- 2. Waitlist leads (Android / iOS launch alerts)
create table if not exists public.waitlist_leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  platform text not null default 'unknown' check (platform in ('android', 'ios', 'web', 'unknown')),
  source text not null default 'landing_page',
  created_at timestamptz not null default now()
);

alter table public.waitlist_leads enable row level security;
create unique index if not exists idx_waitlist_leads_email_platform on public.waitlist_leads (lower(email), platform);

-- 3. Contact inquiries from /contact
create table if not exists public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text null,
  business_type text null,
  topic text not null default 'General',
  message text not null,
  status text not null default 'new' check (status in ('new', 'replied', 'closed')),
  created_at timestamptz not null default now()
);

alter table public.contact_inquiries enable row level security;
create index if not exists idx_contact_inquiries_created_at on public.contact_inquiries (created_at desc);

-- 4. Public shareable invoice token on bookings
alter table public.bookings
  add column if not exists share_token text null;

create unique index if not exists idx_bookings_share_token
  on public.bookings (share_token)
  where share_token is not null;
