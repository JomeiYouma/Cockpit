import type { Request, RequestHandler } from 'express';
import type { ZodSchema, infer as zInfer } from 'zod';

type Source = 'body' | 'query' | 'params';

/**
 * Middleware qui valide une partie de la requête contre un schéma Zod.
 * En cas de succès, remplace `req[source]` par l'objet parsé.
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

/**
 * Relit une partie déjà validée de la requête avec le bon type, sans cast
 * `as unknown as`. À utiliser dans le handler après `validate(schema, source)`
 * sur la route.
 *
 * Le schéma est passé en argument uniquement pour inférer le type — il n'est
 * pas re-exécuté (le middleware l'a déjà fait). Si tu oublies le middleware,
 * le type est garanti mais la donnée ne l'est pas (cast non vérifié).
 *
 * @example
 *   router.post('/', validate(createContactSchema, 'body'), (req, res, next) => {
 *     const input = parsed(req, createContactSchema, 'body');
 *     // input: CreateContactInput (typed, pas de cast)
 *   });
 */
export function parsed<S extends ZodSchema>(
  req: Request,
  _schema: S,
  source: Source = 'body',
): zInfer<S> {
  return req[source] as zInfer<S>;
}
