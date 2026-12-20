-- Composite sort & filter indexes for fast server-side pagination
create index if not exists idx_customers_tenant_created_at
  on public.customers (tenant_id, created_at desc);

create index if not exists idx_customers_tenant_tier
  on public.customers (tenant_id, tier, created_at desc);

create index if not exists idx_bookings_tenant_created_at
  on public.bookings (tenant_id, created_at desc);

create index if not exists idx_bookings_tenant_status_created_at
  on public.bookings (tenant_id, status, created_at desc);

create index if not exists idx_bookings_tenant_customer_created_at
  on public.bookings (tenant_id, customer_id, created_at desc);

create index if not exists idx_assets_tenant_created_at
  on public.assets (tenant_id, created_at desc);

create index if not exists idx_assets_tenant_status_created_at
  on public.assets (tenant_id, status, created_at desc);

create index if not exists idx_notifications_tenant_created_at
  on public.notifications (tenant_id, created_at desc);

create index if not exists idx_notifications_tenant_read_created_at
  on public.notifications (tenant_id, is_read, created_at desc);

create index if not exists idx_maintenance_logs_asset_date
  on public.maintenance_logs (asset_id, date desc);

create index if not exists idx_categories_tenant_created_at
  on public.categories (tenant_id, created_at desc);
