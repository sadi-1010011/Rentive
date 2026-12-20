-- Rentive Phase B Part 1: Configurable Tax/GST & Invoice Settings
-- Default tax is OFF (tax_enabled = false, tax_rate = 0) so existing bookings remain unchanged until enabled.

alter table public.profiles
  add column if not exists tax_enabled boolean not null default false,
  add column if not exists tax_name text not null default 'GST',
  add column if not exists tax_rate numeric not null default 0,
  add column if not exists tax_id text null,
  add column if not exists business_address text null,
  add column if not exists invoice_prefix text not null default 'INV',
  add column if not exists invoice_terms text null,
  add column if not exists default_delivery_fee numeric not null default 50,
  add column if not exists default_security_deposit numeric not null default 500,
  add column if not exists insurance_basic_rate numeric not null default 10,
  add column if not exists insurance_premium_rate numeric not null default 25;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_tax_rate_check'
  ) then
    alter table public.profiles
      add constraint profiles_tax_rate_check
      check (tax_rate >= 0 and tax_rate <= 100);
  end if;
end $$;

alter table public.bookings
  add column if not exists tax_amount numeric not null default 0,
  add column if not exists tax_rate numeric not null default 0,
  add column if not exists tax_name text null;

-- Update atomic booking RPCs to persist tax_amount, tax_rate, and tax_name
create or replace function public.create_booking_atomic(
  p_booking jsonb,
  p_asset_ids uuid[]
)
returns public.bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_tenant_id uuid := (p_booking->>'tenant_id')::uuid;
  v_asset_id uuid;
begin
  insert into public.bookings (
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
  values (
    v_tenant_id,
    (p_booking->>'customer_id')::uuid,
    (p_booking->>'start_date')::timestamptz,
    (p_booking->>'end_date')::timestamptz,
    coalesce(p_booking->>'status', 'Ready for Pickup'),
    coalesce((p_booking->>'total_amount')::numeric, 0),
    p_booking->>'delivery_type',
    p_booking->>'insurance_type',
    (p_booking->>'subtotal')::numeric,
    (p_booking->>'discount')::numeric,
    coalesce((p_booking->>'tax_amount')::numeric, 0),
    coalesce((p_booking->>'tax_rate')::numeric, 0),
    p_booking->>'tax_name',
    (p_booking->>'advance_paid')::numeric,
    (p_booking->>'security_deposit')::numeric,
    p_booking->>'notes',
    p_booking->>'payment_method',
    p_booking->>'discount_type',
    (p_booking->>'discount_value')::numeric
  )
  returning * into v_booking;

  if array_length(p_asset_ids, 1) > 0 then
    foreach v_asset_id in array p_asset_ids loop
      insert into public.booking_assets (booking_id, asset_id)
      values (v_booking.id, v_asset_id);
    end loop;

    if v_booking.status in ('Active', 'Out for Delivery')
       and (v_booking.start_date <= date_trunc('day', now()) + interval '1 day' - interval '1 millisecond') then
      update public.assets
      set status = 'Rented', updated_at = now()
      where id = any(p_asset_ids)
        and tenant_id = v_tenant_id
        and status <> 'Maintenance';
    end if;
  end if;

  return v_booking;
end;
$$;

revoke execute on function public.create_booking_atomic(jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.create_booking_atomic(jsonb, uuid[]) to service_role;

create or replace function public.update_booking_atomic(
  p_booking_id uuid,
  p_tenant_id uuid,
  p_updates jsonb,
  p_replace_assets boolean,
  p_asset_ids uuid[]
)
returns public.bookings
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_booking public.bookings;
  v_asset_id uuid;
begin
  update public.bookings
  set
    customer_id = case when p_updates ? 'customer_id' then (p_updates->>'customer_id')::uuid else customer_id end,
    start_date = case when p_updates ? 'start_date' then (p_updates->>'start_date')::timestamptz else start_date end,
    end_date = case when p_updates ? 'end_date' then (p_updates->>'end_date')::timestamptz else end_date end,
    status = case when p_updates ? 'status' then p_updates->>'status' else status end,
    total_amount = case when p_updates ? 'total_amount' then (p_updates->>'total_amount')::numeric else total_amount end,
    delivery_type = case when p_updates ? 'delivery_type' then p_updates->>'delivery_type' else delivery_type end,
    insurance_type = case when p_updates ? 'insurance_type' then p_updates->>'insurance_type' else insurance_type end,
    subtotal = case when p_updates ? 'subtotal' then (p_updates->>'subtotal')::numeric else subtotal end,
    discount = case when p_updates ? 'discount' then (p_updates->>'discount')::numeric else discount end,
    tax_amount = case when p_updates ? 'tax_amount' then (p_updates->>'tax_amount')::numeric else tax_amount end,
    tax_rate = case when p_updates ? 'tax_rate' then (p_updates->>'tax_rate')::numeric else tax_rate end,
    tax_name = case when p_updates ? 'tax_name' then p_updates->>'tax_name' else tax_name end,
    advance_paid = case when p_updates ? 'advance_paid' then (p_updates->>'advance_paid')::numeric else advance_paid end,
    security_deposit = case when p_updates ? 'security_deposit' then (p_updates->>'security_deposit')::numeric else security_deposit end,
    notes = case when p_updates ? 'notes' then p_updates->>'notes' else notes end,
    payment_method = case when p_updates ? 'payment_method' then p_updates->>'payment_method' else payment_method end,
    discount_type = case when p_updates ? 'discount_type' then p_updates->>'discount_type' else discount_type end,
    discount_value = case when p_updates ? 'discount_value' then (p_updates->>'discount_value')::numeric else discount_value end,
    updated_at = now()
  where id = p_booking_id
    and tenant_id = p_tenant_id
  returning * into v_booking;

  if not found then
    raise exception 'Booking not found' using errcode = 'P0002';
  end if;

  if p_replace_assets then
    delete from public.booking_assets where booking_id = p_booking_id;
    if array_length(p_asset_ids, 1) > 0 then
      foreach v_asset_id in array p_asset_ids loop
        insert into public.booking_assets (booking_id, asset_id)
        values (p_booking_id, v_asset_id);
      end loop;
    end if;
  end if;

  return v_booking;
end;
$$;

revoke execute on function public.update_booking_atomic(uuid, uuid, jsonb, boolean, uuid[]) from public, anon, authenticated;
grant execute on function public.update_booking_atomic(uuid, uuid, jsonb, boolean, uuid[]) to service_role;
