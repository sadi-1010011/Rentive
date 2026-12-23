import type { Request, Response } from 'express';
import { resetDemoWorkspace, verifyCronSecret } from '../services/demo.service';
import { asyncHandler, HttpError } from '../utils/httpError';

/**
 * Manual or scheduled demo workspace reset.
 * Protected via constant-time `x-cron-secret` header matching `process.env.CRON_SECRET`.
 */
export const runDemoReset = asyncHandler(async (req: Request, res: Response) => {
  const configuredSecret = process.env.CRON_SECRET;
  const providedSecret = String(req.headers['x-cron-secret'] || '');

  if (!verifyCronSecret(providedSecret, configuredSecret)) {
    throw new HttpError(401, 'Unauthorized cron invocation.');
  }

  const summary = await resetDemoWorkspace();
  res.json({
    ok: true,
    ...summary,
  });
});
