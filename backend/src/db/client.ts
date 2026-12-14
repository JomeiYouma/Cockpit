import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';
import { mapPgError } from '../lib/pgErrors';

/**
 * Thin wrapper around pg: automatically converts snake_case columns to
 * camelCase properties. For raw SQL without conversion, use `pool` directly.
 */

/**
 * Executor: a PoolClient (ongoing transaction) or `pool` by default.
 * Every repository method that must take part in a transaction accepts a
 * `client?: PoolClient` and passes it down here.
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
 * camelCase → SQL column mapping, with an optional Postgres cast. Used by
 * [[dynamicUpdate]] to build a parameterised dynamic UPDATE without
 * duplicating the mapping loop in every repository.
 */
export type FieldMap = Record<string, { col: string; cast?: string }>;

/** Sentinel: none of the mapped columns was present in the patch. */
export const NO_FIELDS_TO_UPDATE = Symbol('NO_FIELDS_TO_UPDATE');
export type NoFieldsToken = typeof NO_FIELDS_TO_UPDATE;

/**
 * Builds an `UPDATE table SET … WHERE id = $N RETURNING …` dynamically
 * from a fieldMap and a partial patch. Shares the pattern that used to be
 * duplicated in 12+ repositories.
 *
 * Returns [[NO_FIELDS_TO_UPDATE]] if the patch touches no mapped column
 * (the caller then decides whether to return `this.findById(id)` or null).
 * Otherwise runs the UPDATE and returns the row (camelCase), or null if the
 * id does not exist. Postgres errors are turned into `AppError` via `mapPgError`.
 */
export async function dynamicUpdate<T = Record<string, unknown>>(args: {
  table: string;
  idColumn: string;
  id: number;
  /**
   * Accepts any partial interface (the domain `UpdateXxxInput` types have no
   * index signature). Internal cast to read the values dynamically: safe
   * because only the keys present in the fieldMap (which controls the SQL
   * columns) are read.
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
 * Runs a function inside a transaction (BEGIN / COMMIT / ROLLBACK).
 * The `client` passed in must be used for every query of the transaction.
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
