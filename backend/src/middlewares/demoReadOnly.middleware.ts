import type { Response, NextFunction } from 'express';
import type { AuthRequest } from './auth.middleware';

export const DEMO_READ_ONLY_MESSAGE =
  'Demo is read-only — create a free account to try bookings.';

const SAFE_READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Default-deny read-only guard for demo sessions: rejects every non-GET/HEAD/OPTIONS
 * request with HTTP 403 and a friendly message.
 */
export function blockDemoWrites(req: AuthRequest, res: Response, next: NextFunction): void {
  if (req.isDemo && !SAFE_READ_METHODS.has(req.method.toUpperCase())) {
    res.status(403).json({ error: DEMO_READ_ONLY_MESSAGE });
    return;
  }
  next();
}
