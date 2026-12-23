import type { Request, Response, NextFunction } from 'express';
import type { User } from '@supabase/supabase-js';
import {
  getDemoTokenSecret,
  isDemoEnabled,
  isDemoTokenString,
  verifyDemoTenantActive,
  verifyDemoToken,
} from '../services/demo.service';
import { getAdminClient, supabase } from '../services/supabase';
import { HttpError } from '../utils/httpError';
import { blockDemoWrites } from './demoReadOnly.middleware';

export interface AuthRequest extends Request {
  user?: User;
  isDemo?: boolean;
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

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: No token provided' });
    return;
  }

  // Unambiguous prefix routing: demo tokens NEVER fall through to Supabase JWT verification.
  if (isDemoTokenString(token)) {
    try {
      if (!isDemoEnabled()) {
        res.status(401).json({ error: 'Unauthorized: Invalid or expired demo session' });
        return;
      }

      const secret = getDemoTokenSecret();
      if (!secret) {
        res.status(401).json({ error: 'Unauthorized: Invalid or expired demo session' });
        return;
      }

      const result = verifyDemoToken(token, secret);
      if (!result.valid) {
        res.status(401).json({ error: 'Unauthorized: Invalid or expired demo session' });
        return;
      }

      const adminSupabase = getAdminClient();
      const stillDemo = await verifyDemoTenantActive(adminSupabase, result.payload.sub);
      if (!stillDemo) {
        res.status(401).json({ error: 'Unauthorized: Invalid or expired demo session' });
        return;
      }

      req.isDemo = true;
      req.user = {
        id: result.payload.sub,
        app_metadata: {},
        user_metadata: {},
        aud: 'demo',
        created_at: '',
      } as User;

      // Default-deny write protection across every protected route using requireAuth.
      blockDemoWrites(req, res, next);
      return;
    } catch {
      res.status(500).json({ error: 'Internal server error during authentication' });
      return;
    }
  }

  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }

    req.isDemo = false;
    req.user = user;
    next();
  } catch {
    res.status(500).json({ error: 'Internal server error during authentication' });
  }
};
