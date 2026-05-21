import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../lib/errors';

/**
 * Laisse passer toutes les requêtes en lecture (GET/HEAD/OPTIONS).
 * Bloque les écritures (POST/PATCH/PUT/DELETE) si l'utilisateur a le rôle
 * `lecteur` — qui équivaut donc à un accès consultation seule.
 *
 * À chaîner APRÈS `authRequired` pour que `req.user` soit disponible.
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
