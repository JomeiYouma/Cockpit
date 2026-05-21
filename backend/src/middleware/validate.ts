import type { RequestHandler } from 'express';
import type { ZodSchema } from 'zod';

type Source = 'body' | 'query' | 'params';

/**
 * Middleware qui valide une partie de la requête contre un schéma Zod.
 * En cas de succès, remplace `req[source]` par l'objet parsé (et donc typé).
 */
export function validate(schema: ZodSchema, source: Source = 'body'): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(result.error);
      return;
    }
    (req as Record<Source, unknown>)[source] = result.data;
    next();
  };
}
