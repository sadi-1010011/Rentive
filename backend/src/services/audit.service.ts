import type { SupabaseClient } from '@supabase/supabase-js';

export type AuditAction =
  | 'workspace_export'
  | 'document_view'
  | 'document_delete'
  | 'account_delete'
  | 'invoice_token_revoke'
  | 'invoice_token_regenerate'
  | 'deletion_dry_run'
  | 'condition_photo_view'
  | 'condition_photo_delete'
  | 'asset_quarantine'
  | 'asset_quarantine_clear';

export interface AuditLogInput {
  tenantId: string;
  actorUserId: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Best-effort audit log writer for sensitive actions (exports, ID document access/delete,
 * account deletion). Never logs secrets, tokens, or raw document URLs.
 */
export async function recordAuditLog(
  supabase: SupabaseClient,
  entry: AuditLogInput,
): Promise<void> {
  try {
    const { error } = await supabase.from('audit_logs').insert({
      tenant_id: entry.tenantId,
      actor_user_id: entry.actorUserId,
      action: entry.action,
      resource_type: entry.resourceType,
      resource_id: entry.resourceId ?? null,
      metadata: entry.metadata ?? {},
    });
    if (error) {
      process.stderr.write(
        `[Audit] Failed to record ${entry.action} for tenant=${entry.tenantId}: ${error.message}\n`,
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    process.stderr.write(`[Audit] Unexpected failure recording ${entry.action}: ${msg}\n`);
  }
}
