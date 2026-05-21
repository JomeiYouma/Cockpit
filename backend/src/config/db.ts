import { Pool, types } from 'pg';
import { env } from './env';
import { logger } from './logger';

// Garder les colonnes DATE (1082) comme strings YYYY-MM-DD au lieu d'objets Date.
// Évite la dérive timezone introduite par JSON.stringify sur un Date local.
types.setTypeParser(types.builtins.DATE, (val) => val);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  logger.error({ err }, 'Erreur inattendue sur le pool PostgreSQL');
});

export async function closePool(): Promise<void> {
  await pool.end();
}
