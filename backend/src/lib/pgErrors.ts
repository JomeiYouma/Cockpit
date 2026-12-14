import { env } from '../config/env';
import { ConflictError, ValidationError } from './errors';

interface PgErrorLike {
  code?: string;
  constraint?: string;
  detail?: string;
  table?: string;
  column?: string;
}

const isProd = env.NODE_ENV === 'production';

/**
 * In production, neither the constraint name nor the Postgres `detail`
 * (which may contain the conflicting value and the table schema) is
 * returned. In dev, the information is kept for debugging.
 */
function pgDetails(e: PgErrorLike, fields: Array<keyof PgErrorLike>): Record<string, unknown> | undefined {
  if (isProd) return undefined;
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (e[f] !== undefined) out[f] = e[f];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function pgMessageSuffix(e: PgErrorLike, field: keyof PgErrorLike): string {
  if (isProd) return '';
  return e[field] ? ` (${e[field]})` : '';
}

/**
 * Turns a Postgres error into a domain AppError. Use it in repositories
 * around INSERT / UPDATE statements that may violate constraints.
 */
export function mapPgError(err: unknown): Error {
  const e = err as PgErrorLike;
  if (!e || typeof e !== 'object' || !('code' in e)) {
    return err as Error;
  }
  switch (e.code) {
    case '23505':
      return new ConflictError(
        `Conflit d'unicité${pgMessageSuffix(e, 'constraint')}`,
        pgDetails(e, ['constraint', 'detail']),
      );
    case '23503':
      return new ValidationError(
        `Référence invalide${pgMessageSuffix(e, 'constraint')}`,
        pgDetails(e, ['constraint', 'detail']),
      );
    case '23502':
      return new ValidationError(
        `Champ obligatoire manquant${pgMessageSuffix(e, 'column')}`,
        pgDetails(e, ['column']),
      );
    case '22P02':
      return new ValidationError('Valeur invalide pour le type attendu', pgDetails(e, ['detail']));
    default:
      return err as Error;
  }
}
