-- =============================================================================
-- Rollback Script for supabase/migrations/20261230_phase2a_launch_gate.sql
-- DO NOT run unless reverting Phase 2A launch-gate DB changes.
-- =============================================================================

-- 1. Drop atomic activation RPC (redeploy prior backend first!)
DROP FUNCTION IF EXISTS public.activate_subscription_atomic(
  uuid, text, text, integer, text, text, text, text, timestamptz, timestamptz, text, text, timestamptz
);

-- 2. Revert audit_logs constraint to original 4 actions
-- Note: delete or archive rows with new action names first if any exist.
-- DELETE FROM public.audit_logs WHERE action IN ('invoice_token_revoke', 'invoice_token_regenerate', 'deletion_dry_run');
ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_action_check;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_action_check
  CHECK (action IN ('workspace_export', 'document_view', 'document_delete', 'account_delete'));

-- 3. Drop subscription_payments table (back up rows first if production data exists!)
-- DROP TABLE IF EXISTS public.subscription_payments;

-- 4. Note on RLS policies:
-- Leaving the hardened TO authenticated + WITH CHECK policies in place is safe
-- and backward-compatible with all app queries; rollback of policies is not recommended.
