-- =============================================================================
-- Rentive Phase A Migration: Core Integrity, Customer Schema, Storage & Atomic RPCs
-- Target project: yphomtxxjzkdyynqnurd (run in Supabase SQL Editor)
-- Idempotent: safe to re-run
-- =============================================================================

-- 1. Align `customers` table with frontend registration & CRM fields
alter table public.customers
  add column if not exists tier text not null default 'Standard',
  add column if not exists dob date null,
  add column if not exists avatar_url text null,
  add column if not exists address text null,
  add column if not exists notes text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'customers_tier_check'
  ) then
    alter table public.customers
      add constraint customers_tier_check
      check (tier in ('Standard', 'Premium', 'VIP Gold'));
  end if;
end $$;

-- Helpful indexes for multi-tenant performance
create index if not exists idx_assets_tenant_id on public.assets (tenant_id);
create index if not exists idx_bookings_tenant_start_end on public.bookings (tenant_id, start_date, end_date);
create index if not exists idx_customers_tenant_id on public.customers (tenant_id);
create index if not exists idx_customer_documents_tenant_customer on public.customer_documents (tenant_id, customer_id);
create index if not exists idx_maintenance_logs_asset_status on public.maintenance_logs (asset_id, status);
create index if not exists idx_notifications_tenant_read on public.notifications (tenant_id, is_read);

-- 2. Storage Buckets (public read for catalog/avatars, private signed URLs for ID proofs)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('assets', 'assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('categories', 'categories', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('customer-documents', 'customer-documents', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: users upload/read/update/delete strictly inside their own `<auth.uid()>/...` folder
drop policy if exists "rentive_public_buckets_read" on storage.objects;
create policy "rentive_public_buckets_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id in ('assets', 'categories', 'avatars'));

drop policy if exists "rentive_user_storage_select_private" on storage.objects;
create policy "rentive_user_storage_select_private"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'customer-documents'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "rentive_user_storage_insert" on storage.objects;
create policy "rentive_user_storage_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id in ('assets', 'categories', 'avatars', 'customer-documents')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "rentive_user_storage_update" on storage.objects;
create policy "rentive_user_storage_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id in ('assets', 'categories', 'avatars', 'customer-documents')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id in ('assets', 'categories', 'avatars', 'customer-documents')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

drop policy if exists "rentive_user_storage_delete" on storage.objects;
create policy "rentive_user_storage_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('assets', 'categories', 'avatars', 'customer-documents')
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- 3. Atomic Booking RPC: create booking + attach assets + sync status in a single transaction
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

-- 4. Atomic Booking Update RPC: update booking + safely replace linked assets in one transaction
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
