import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../lib/errors';

/**
 * Lets every read request through (GET/HEAD/OPTIONS).
 * Blocks writes (POST/PATCH/PUT/DELETE) if the user has the `lecteur`
 * role, which therefore means read-only access.
 *
 * Chain AFTER `authRequired` so that `req.user` is available.
 */
export const requireWriteAccess: RequestHandler = (req, _res, next) => {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  if (!req.user) {
    next(new UnauthorizedError());
    return;
  }
  if (req.user.role === 'lecteur') {
    next(
      new ForbiddenError(
        "Compte en lecture seule — un admin doit te promouvoir pour écrire",
      ),
    );
    return;
  }
  next();
};
