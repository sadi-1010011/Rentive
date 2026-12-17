import type { Request, Response, NextFunction } from 'express';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { HttpError } from '../utils/httpError';

export interface AuthRequest extends Request {
  user?: User;
}

export function requireTenantId(req: AuthRequest): string {
  const tenantId = req.user?.id;
  if (!tenantId) {
    throw new HttpError(401, 'Unauthorized');
  }
  return tenantId;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: No token provided' });
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(500).json({ error: 'Internal server error during authentication' });
  }
};
