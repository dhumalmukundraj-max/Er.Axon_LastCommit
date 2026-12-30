import { NextFunction, Request, Response } from 'express';
import { User } from '@supabase/supabase-js';
import { isSupabaseConfigured } from '../config/env';
import { createUserSupabaseClient, getAdminSupabaseClient } from '../services/supabase';

export interface AuthenticatedRequest extends Request {
  user?: User;
  accessToken?: string;
}

/**
 * Requires a valid Supabase Bearer JWT token.
 * Used for AI Chat, Team Collaboration, and Profile endpoints.
 * NEVER used on Error Mentor endpoints.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isSupabaseConfigured()) {
    res.status(503).json({
      error: 'Authentication service is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to access this feature.',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({
      error: 'Invalid authorization header.',
      code: 'UNAUTHORIZED',
    });
    return;
  }

  try {
    const supabase = getAdminSupabaseClient();
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      res.status(401).json({
        error: 'Session expired or invalid. Please sign in again.',
        code: 'INVALID_TOKEN',
      });
      return;
    }

    req.user = data.user;
    req.accessToken = token;
    next();
  } catch {
    res.status(500).json({
      error: 'Failed to verify authentication token.',
      code: 'AUTH_VERIFICATION_FAILED',
    });
  }
}

export function getUserDb(req: AuthenticatedRequest) {
  if (!req.accessToken) {
    throw new Error('Missing user access token on authenticated request.');
  }
  return createUserSupabaseClient(req.accessToken);
}
