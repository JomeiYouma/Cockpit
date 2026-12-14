import { Pool, types } from 'pg';
import { env } from './env';
import { logger } from './logger';

// Keep DATE columns (1082) as YYYY-MM-DD strings instead of Date objects.
// Avoids the timezone drift JSON.stringify introduces on a local Date.
types.setTypeParser(types.builtins.DATE, (val) => val);

// Parse BIGINT (int8, OID 20) as a JS number. By default pg returns a string
// to avoid losing precision beyond Number.MAX_SAFE_INTEGER (2^53), but
// Cockpit IDs will never reach that bound and the TS types already declare
// `number` everywhere. Without this parser, BIGINT `id_*` values come back as
// strings and forms that send them back unchanged fail Zod validation
// (`Expected number, received string`). Every `count(*)` in the codebase is
// explicitly cast to `::text`, so this switch does not affect them.
types.setTypeParser(types.builtins.INT8, (val) => parseInt(val, 10));

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  logger.error({ err }, 'Unexpected error on the PostgreSQL pool');
});

export async function closePool(): Promise<void> {
  await pool.end();
}
