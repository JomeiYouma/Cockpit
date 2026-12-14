import type { Request, RequestHandler } from 'express';
import type { ZodSchema, infer as zInfer } from 'zod';

type Source = 'body' | 'query' | 'params';

/**
 * Middleware that validates part of the request against a Zod schema.
 * On success, replaces `req[source]` with the parsed object.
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
 * Reads back an already validated part of the request with the right type,
 * without an `as unknown as` cast. Use it in the handler after
 * `validate(schema, source)` on the route.
 *
 * The schema is passed only to infer the type: it is not run again (the
 * middleware already did). If the middleware is missing, the type is
 * guaranteed but the data is not (unchecked cast).
 *
 * @example
 *   router.post('/', validate(createContactSchema, 'body'), (req, res, next) => {
 *     const input = parsed(req, createContactSchema, 'body');
 *     // input: CreateContactInput (typed, no cast)
 *   });
 */
export function parsed<S extends ZodSchema>(
  req: Request,
  _schema: S,
  source: Source = 'body',
): zInfer<S> {
  return req[source] as zInfer<S>;
}
