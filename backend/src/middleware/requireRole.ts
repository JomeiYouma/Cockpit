import type { RequestHandler } from 'express';
import type { RoleUser } from '../domain/user';
import { ForbiddenError, UnauthorizedError } from '../lib/errors';

/**
 * Chain AFTER `authRequired`. Responds 403 if the user has none of the
 * allowed roles.
 */
export function requireRole(...allowedRoles: RoleUser[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      next(new UnauthorizedError());
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError(`Rôle requis : ${allowedRoles.join(' ou ')}`));
      return;
    }
    next();
  };
}
