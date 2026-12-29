import { Request, Response, NextFunction } from 'express';
import { getDb } from '../db/connection.js';

export interface AuthUser {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: string;
  organization: string;
  can_access_pii: number;
  permissions: string[];
  assignedSites: string[];
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
    }
  }
}

export function attachAuthUser(req: Request, res: Response, next: NextFunction): void {
  const db = getDb();
  const userId = (req.headers['x-user-id'] as string) || 'USR-01';
  const userRow = db.prepare('SELECT * FROM users WHERE id = ? AND status = ?').get(userId, 'Active') as Record<string, unknown> | undefined;

  if (!userRow) {
    res.status(401).json({ error: 'Invalid or suspended user session' });
    return;
  }

  const siteRows = db
    .prepare('SELECT site_id FROM user_site_assignments WHERE user_id = ?')
    .all(userId) as Array<{ site_id: string }>;

  req.authUser = {
    id: String(userRow.id),
    username: String(userRow.username),
    full_name: String(userRow.full_name),
    email: String(userRow.email),
    role: String(userRow.role),
    organization: String(userRow.organization),
    can_access_pii: Number(userRow.can_access_pii),
    permissions: JSON.parse(String(userRow.permissions_json || '[]')),
    assignedSites: siteRows.map((s) => s.site_id),
  };

  next();
}

export function requirePermission(perm: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!user.permissions.includes(perm)) {
      res.status(403).json({
        error: `Permission denied: role '${user.role}' lacks '${perm}' privilege.`,
      });
      return;
    }
    next();
  };
}
