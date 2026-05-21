import type { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';

/**
 * Wrapper léger autour de pg : convertit automatiquement les colonnes snake_case
 * en propriétés camelCase. Pour le SQL brut sans conversion, utiliser `pool` directement.
 */

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await pool.query<QueryResultRow>(text, params as never);
  return rowsToCamel<T>(result.rows);
}

export async function queryOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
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
