import type { NextFunction, Request, Response } from 'express';
import { captureException, logEvent } from '../services/observability.service';
import { HttpError } from '../utils/httpError';

interface SupabaseLikeError {
  code?: string;
  message?: string;
}

function isSupabaseLikeError(err: unknown): err is SupabaseLikeError {
  return typeof err === 'object' && err !== null && ('code' in err || 'message' in err);
}

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  if (isSupabaseLikeError(err)) {
    if (err.code === 'PGRST116') {
      res.status(404).json({ error: 'Resource not found' });
      return;
    }
    if (err.code === '23505') {
      res.status(409).json({ error: 'A record with these details already exists' });
      return;
    }
    if (err.code === '23503') {
      if (err.message?.includes('Cannot delete asset')) {
        res.status(409).json({ error: err.message, code: 'ASSET_DELETE_BLOCKED' });
        return;
      }
      res.status(400).json({ error: 'Referenced record does not exist' });
      return;
    }
  }

  const message =
    process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Internal server error';

  logEvent('error', 'api.unhandled_error', {
    message: err instanceof Error ? err.message : String(err),
  });
  void captureException(err, { scope: 'express_error_handler' });
  res.status(500).json({ error: message });
};
