-- Rentive Billing: Persist subscription period start, captured payment amount/currency, and receipt reference

alter table public.subscriptions
  add column if not exists current_period_start timestamptz null,
  add column if not exists pending_receipt_reference text null,
  add column if not exists last_payment_amount_paise integer null,
  add column if not exists last_payment_currency text null,
  add column if not exists last_receipt_reference text null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'subscriptions_last_payment_amount_positive_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_last_payment_amount_positive_check
      check (last_payment_amount_paise is null or last_payment_amount_paise > 0);
  end if;
end $$;

create index if not exists idx_subscriptions_last_receipt_reference
  on public.subscriptions (last_receipt_reference)
  where last_receipt_reference is not null;
