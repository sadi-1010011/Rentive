import type { Response } from 'express';
import { AuthRequest, requireTenantId } from '../middlewares/auth.middleware';
import { getAdminClient } from '../services/supabase';
import { generateAnalyticsReport, generateDashboardMetrics } from '../services/analytics.service';
import { asyncHandler } from '../utils/httpError';
import { validateEnum } from '../utils/validation';

const ALLOWED_TIMEFRAMES = ['7d', '30d', 'ytd'] as const;

export const getAnalytics = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const rawTimeframe = req.query.timeframe;
  const timeframe =
    rawTimeframe !== undefined
      ? validateEnum(rawTimeframe, ALLOWED_TIMEFRAMES, 'timeframe')
      : '30d';

  const supabase = getAdminClient();
  const report = await generateAnalyticsReport(supabase, tenantId, timeframe);
  res.json(report);
});

export const getDashboardMetrics = asyncHandler(async (req: AuthRequest, res: Response) => {
  const tenantId = requireTenantId(req);
  const supabase = getAdminClient();
  const metrics = await generateDashboardMetrics(supabase, tenantId);
  res.json(metrics);
});
