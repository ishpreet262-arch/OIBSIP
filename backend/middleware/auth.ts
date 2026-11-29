import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export interface AuthUser {
  userId: string;
  role: 'user' | 'admin';
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

function parseCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export function extractAuthToken(req: Request): { token?: string; source: 'bearer' | 'cookie' | 'none' } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), source: 'bearer' };
  }
  const cookieToken = parseCookie(req.headers.cookie, 'fornace_token');
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return { source: 'none' };
}

export function authenticate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const { token, source } = extractAuthToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  // CSRF check for cookie-authenticated state-changing requests without Bearer header
  if (source === 'cookie' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.headers.origin;
    const expectedHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
    const xRequestedWith = req.headers['x-requested-with'];
    if (origin) {
      try {
        const originHost = new URL(origin).host;
        if (expectedHost && originHost !== expectedHost && !xRequestedWith) {
          return res.status(403).json({ error: 'Cross-origin request rejected.' });
        }
      } catch {
        return res.status(403).json({ error: 'Invalid request origin.' });
      }
    } else if (!xRequestedWith) {
      return res.status(403).json({ error: 'Missing request verification header.' });
    }
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as AuthUser;
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  next();
}

export function asyncHandler(
  fn: (req: AuthenticatedRequest, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
