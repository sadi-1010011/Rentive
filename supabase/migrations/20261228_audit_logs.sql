-- =============================================================================
-- Rentive Migration: Security & Compliance Audit Logs (Idempotent)
-- Records workspace exports, ID document views/deletes, and account deletions.
-- Service-role only: RLS enabled with zero anon/authenticated policies.
-- =============================================================================

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  actor_user_id uuid not null,
  action text not null check (action in ('workspace_export', 'document_view', 'document_delete', 'account_delete')),
  resource_type text not null,
  resource_id text null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

create index if not exists idx_audit_logs_tenant_created_at
  on public.audit_logs (tenant_id, created_at desc);

create index if not exists idx_audit_logs_action_created_at
  on public.audit_logs (action, created_at desc);
