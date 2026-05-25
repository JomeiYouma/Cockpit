import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';
import { mapPgError } from '../lib/pgErrors';

/**
 * Wrapper léger autour de pg : convertit automatiquement les colonnes snake_case
 * en propriétés camelCase. Pour le SQL brut sans conversion, utiliser `pool` directement.
 */

/**
 * Exécuteur : un PoolClient (transaction en cours) ou `pool` par défaut.
 * Tous les repository methods qui doivent participer à une transaction
 * acceptent un `client?: PoolClient` qu'ils propagent ici.
 */
type Executor = PoolClient | typeof pool;

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
  client?: PoolClient,
): Promise<T[]> {
  const executor: Executor = client ?? pool;
  const result = await executor.query<QueryResultRow>(text, params as never);
  return rowsToCamel<T>(result.rows);
}

export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
  client?: PoolClient,
): Promise<T | null> {
  const rows = await query<T>(text, params, client);
  return rows[0] ?? null;
}

/**
 * Mapping camelCase → colonne SQL + cast Postgres optionnel. Utilisé par
 * [[dynamicUpdate]] pour construire un UPDATE dynamique paramétré sans
 * dupliquer la boucle de mapping dans chaque repository.
 */
export type FieldMap = Record<string, { col: string; cast?: string }>;

/** Sentinel : aucune colonne mappée n'était présente dans le patch. */
export const NO_FIELDS_TO_UPDATE = Symbol('NO_FIELDS_TO_UPDATE');
export type NoFieldsToken = typeof NO_FIELDS_TO_UPDATE;

/**
 * Construit dynamiquement un `UPDATE table SET … WHERE id = $N RETURNING …`
 * à partir d'un fieldMap et d'un patch partiel. Mutualise le pattern
 * dupliqué dans 12+ repositories.
 *
 * Renvoie [[NO_FIELDS_TO_UPDATE]] si le patch ne touche aucune colonne mappée
 * (le caller décide alors de retourner `this.findById(id)` ou null). Sinon
 * exécute l'UPDATE et renvoie la ligne (camelCase), ou null si l'id n'existe
 * pas. Les erreurs Postgres sont traduites en `AppError` via `mapPgError`.
 */
export async function dynamicUpdate<T = Record<string, unknown>>(args: {
  table: string;
  idColumn: string;
  id: number;
  /**
   * Accepte n'importe quelle interface partielle (les `UpdateXxxInput` du
   * domaine n'ont pas d'index signature). Cast interne pour lire les valeurs
   * dynamiquement — sûr puisqu'on n'extrait que les clés présentes dans le
   * fieldMap (qui contrôle les colonnes SQL).
   */
  patch: object;
  fieldMap: FieldMap;
  returningCols: string;
}): Promise<T | null | NoFieldsToken> {
  const patchRecord = args.patch as Record<string, unknown>;
  const sets: string[] = [];
  const params: unknown[] = [];
  let i = 1;
  for (const [k, def] of Object.entries(args.fieldMap)) {
    if (k in patchRecord) {
      const cast = def.cast ? `::${def.cast}` : '';
      sets.push(`${def.col} = $${i++}${cast}`);
      params.push(patchRecord[k]);
    }
  }
  if (sets.length === 0) return NO_FIELDS_TO_UPDATE;
  params.push(args.id);
  try {
    return await queryOne<T>(
      `UPDATE ${args.table} SET ${sets.join(', ')}
        WHERE ${args.idColumn} = $${params.length}
        RETURNING ${args.returningCols}`,
      params,
    );
  } catch (err) {
    throw mapPgError(err);
  }
}

/**
 * Exécute une fonction dans une transaction (BEGIN / COMMIT / ROLLBACK).
 * Le `client` passé doit être utilisé pour toutes les requêtes de la transaction.
 */
export async function tx<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
