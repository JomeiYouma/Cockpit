import type { RequestHandler } from 'express';
import type { RoleUser } from '../domain/user';
import { ForbiddenError, UnauthorizedError } from '../lib/errors';

/**
 * À chaîner APRÈS `authRequired`. Refuse 403 si l'utilisateur n'a pas
 * un des rôles autorisés.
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
