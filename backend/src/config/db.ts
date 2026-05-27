import { Pool, types } from 'pg';
import { env } from './env';
import { logger } from './logger';

// Garder les colonnes DATE (1082) comme strings YYYY-MM-DD au lieu d'objets Date.
// Évite la dérive timezone introduite par JSON.stringify sur un Date local.
types.setTypeParser(types.builtins.DATE, (val) => val);

// Parser BIGINT (int8, OID 20) en JS number. Par défaut pg renvoie une string
// pour éviter la perte de précision au-delà de Number.MAX_SAFE_INTEGER (2^53),
// mais les IDs de Cockpit n'atteindront jamais cette borne et les types TS
// déclarent déjà `number` partout. Sans ce parser, les `id_*` BIGINT remontent
// en string et les formulaires qui les renvoient tels quels échouent côté
// Zod (`Expected number, received string`). Tous les `count(*)` du codebase
// sont cast en `::text` explicitement, donc cette bascule ne les affecte pas.
types.setTypeParser(types.builtins.INT8, (val) => parseInt(val, 10));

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
