import type { Request, Response } from 'express';
import { recordAuditLog } from '../services/audit.service';
import { verifyCronSecret } from '../services/demo.service';
import { logEvent } from '../services/observability.service';
import { getAdminClient } from '../services/supabase';
import { asyncHandler, HttpError } from '../utils/httpError';

const RETENTION_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface DeletionCandidate {
  tenantId: string;
  planId: string;
  status: string;
  expiredAt: string;
  daysSinceExpiry: number;
  eligibleForReview: boolean;
}

export interface DeletionDryRunDeps {
  getClient?: () => ReturnType<typeof getAdminClient>;
  cronSecret?: string;
  now?: () => Date;
}

/**
 * Pure selector identifying non-demo accounts whose trial or prepaid subscription
 * expired >= 30 days ago. Never deletes anything — manual review only.
 */
export function selectDeletionCandidates(
  rows: Array<{
    tenant_id: string;
    plan_id: string;
    status: string;
    trial_ends_at?: string | null;
    current_period_end?: string | null;
    isDemo?: boolean;
  }>,
  now = new Date(),
): DeletionCandidate[] {
  const nowMs = now.getTime();
  const candidates: DeletionCandidate[] = [];

  for (const row of rows) {
    if (row.isDemo) continue;
    const expiryIso =
      row.plan_id === 'trial'
        ? row.trial_ends_at ?? row.current_period_end ?? null
        : row.current_period_end ?? null;
    if (!expiryIso) continue;
    const expiryMs = Date.parse(expiryIso);
    if (!Number.isFinite(expiryMs) || expiryMs >= nowMs) continue;

    // Skip rows that are somehow marked active with a future date (already guarded above)
    const daysSinceExpiry = Math.floor((nowMs - expiryMs) / MS_PER_DAY);
    if (daysSinceExpiry >= RETENTION_DAYS) {
      candidates.push({
        tenantId: row.tenant_id,
        planId: row.plan_id,
        status: row.status,
        expiredAt: expiryIso,
        daysSinceExpiry,
        eligibleForReview: true,
      });
    }
  }

  return candidates.sort((a, b) => b.daysSinceExpiry - a.daysSinceExpiry);
}

/**
 * Strictly READ-ONLY dry-run report endpoint for 30-day post-expiry account cleanup.
 * Protected via constant-time `x-cron-secret` header. Never modifies or deletes data.
 */
export function createDeletionDryRunHandler(deps: DeletionDryRunDeps = {}) {
  const getClient = deps.getClient ?? getAdminClient;
  const getNow = deps.now ?? (() => new Date());

  return asyncHandler(async (req: Request, res: Response) => {
    const configuredSecret = deps.cronSecret ?? process.env.CRON_SECRET;
    const providedSecret = String(req.headers['x-cron-secret'] || '');

    if (!verifyCronSecret(providedSecret, configuredSecret)) {
      throw new HttpError(401, 'Unauthorized cron invocation.');
    }

    const supabase = getClient();
    const now = getNow();

    const [{ data: subs, error: subErr }, { data: demoProfiles, error: demoErr }] =
      await Promise.all([
        supabase
          .from('subscriptions')
          .select('tenant_id, plan_id, status, trial_ends_at, current_period_end'),
        supabase.from('profiles').select('id').eq('is_demo', true),
      ]);

    if (subErr) throw subErr;
    if (demoErr) throw demoErr;

    const demoIds = new Set((demoProfiles || []).map((p) => p.id));
    const candidates = selectDeletionCandidates(
      (subs || []).map((s) => ({ ...s, isDemo: demoIds.has(s.tenant_id) })),
      now,
    );

    const systemActorId = '00000000-0000-0000-0000-000000000000';
    await recordAuditLog(supabase as never, {
      tenantId: systemActorId,
      actorUserId: systemActorId,
      action: 'deletion_dry_run',
      resourceType: 'retention_report',
      resourceId: now.toISOString().slice(0, 10),
      metadata: {
        dryRun: true,
        retentionDays: RETENTION_DAYS,
        candidateCount: candidates.length,
        deletedCount: 0,
      },
    });

    logEvent('info', 'retention.deletion_dry_run', {
      dryRun: true,
      candidateCount: candidates.length,
      deletedCount: 0,
    });

    res.json({
      dryRun: true,
      autoDeleteEnabled: false,
      retentionDays: RETENTION_DAYS,
      evaluatedAt: now.toISOString(),
      candidateCount: candidates.length,
      deletedCount: 0,
      candidates,
      note: 'Dry-run report only. No accounts or data were modified or deleted. Follow docs/dev/deletion-30day-runbook.md after manual verification.',
    });
  });
}

export const runDeletionDryRun = createDeletionDryRunHandler();
