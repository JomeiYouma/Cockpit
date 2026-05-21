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
 * En prod on ne renvoie ni le nom de la contrainte, ni le `detail` Postgres
 * (qui peut contenir la valeur en conflit et le schéma de la table). En dev,
 * on garde l'info pour débugger.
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
 * Convertit une erreur Postgres en AppError métier. À utiliser dans les
 * repositories autour des INSERT / UPDATE qui peuvent violer des contraintes.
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
