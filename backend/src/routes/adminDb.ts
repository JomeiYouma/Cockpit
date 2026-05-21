import { spawn } from 'node:child_process';
import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireRole } from '../middleware/requireRole';
import { pool } from '../config/db';
import { env } from '../config/env';
import { auditService } from '../services/auditService';
import { logger } from '../config/logger';

export const adminDbRouter = Router();
adminDbRouter.use(authRequired, requireRole('admin'));

interface ColumnInfo {
  name: string;
  type: string;
  nullable: boolean;
  isPk: boolean;
  isFk: boolean;
}

interface TableInfo {
  name: string;
  columns: ColumnInfo[];
}

interface ForeignKey {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

// Tables internes/techniques exclues du diagramme métier
const EXCLUDED_TABLES = new Set(['session', 'pgmigrations']);

/** Introspecte le schéma public et renvoie tables + FK pour rendu Mermaid. */
adminDbRouter.get('/schema', async (_req, res, next) => {
  try {
    const tablesRes = await pool.query<{ table_name: string }>(`
      SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'
         AND table_type = 'BASE TABLE'
       ORDER BY table_name
    `);

    const colsRes = await pool.query<{
      table_name: string;
      column_name: string;
      data_type: string;
      is_nullable: string;
    }>(`
      SELECT table_name, column_name, data_type, is_nullable
        FROM information_schema.columns
       WHERE table_schema = 'public'
       ORDER BY table_name, ordinal_position
    `);

    const pkRes = await pool.query<{ table_name: string; column_name: string }>(`
      SELECT tc.table_name, kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON kcu.constraint_name = tc.constraint_name
         AND kcu.table_schema = tc.table_schema
       WHERE tc.constraint_type = 'PRIMARY KEY'
         AND tc.table_schema = 'public'
    `);

    const fkRes = await pool.query<{
      from_table: string;
      from_column: string;
      to_table: string;
      to_column: string;
    }>(`
      SELECT tc.table_name AS from_table,
             kcu.column_name AS from_column,
             ccu.table_name AS to_table,
             ccu.column_name AS to_column
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON kcu.constraint_name = tc.constraint_name
         AND kcu.table_schema = tc.table_schema
        JOIN information_schema.constraint_column_usage ccu
          ON ccu.constraint_name = tc.constraint_name
         AND ccu.table_schema = tc.table_schema
       WHERE tc.constraint_type = 'FOREIGN KEY'
         AND tc.table_schema = 'public'
    `);

    const pkSet = new Set(pkRes.rows.map((r) => `${r.table_name}.${r.column_name}`));
    const fkSet = new Set(fkRes.rows.map((r) => `${r.from_table}.${r.from_column}`));

    const colsByTable = new Map<string, ColumnInfo[]>();
    for (const c of colsRes.rows) {
      if (EXCLUDED_TABLES.has(c.table_name)) continue;
      const list = colsByTable.get(c.table_name) ?? [];
      list.push({
        name: c.column_name,
        type: c.data_type,
        nullable: c.is_nullable === 'YES',
        isPk: pkSet.has(`${c.table_name}.${c.column_name}`),
        isFk: fkSet.has(`${c.table_name}.${c.column_name}`),
      });
      colsByTable.set(c.table_name, list);
    }

    const tables: TableInfo[] = tablesRes.rows
      .filter((t) => !EXCLUDED_TABLES.has(t.table_name))
      .map((t) => ({ name: t.table_name, columns: colsByTable.get(t.table_name) ?? [] }));

    const foreignKeys: ForeignKey[] = fkRes.rows
      .filter((r) => !EXCLUDED_TABLES.has(r.from_table) && !EXCLUDED_TABLES.has(r.to_table))
      .map((r) => ({
        fromTable: r.from_table,
        fromColumn: r.from_column,
        toTable: r.to_table,
        toColumn: r.to_column,
      }));

    res.json({ tables, foreignKeys });
  } catch (err) {
    next(err);
  }
});

/**
 * Stream un backup pg_dump SQL complet (DDL + données). Nécessite que le
 * binaire `pg_dump` soit dans le PATH du process backend.
 *
 * Sur Windows : installer postgresql-client (ou avoir Postgres natif installé).
 * Sur Linux/Mac : `apt install postgresql-client` / `brew install postgresql`.
 */
adminDbRouter.get('/export', async (req, res, next) => {
  try {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `crm_a21_backup_${stamp}.sql`;

    await auditService.log({
      type: 'db.export',
      actorUserId: req.user!.idUser,
      payload: { filename },
      req,
    });

    // Args explicites pour éviter l'injection ; on passe l'URL via env PGURL et un argument neutre.
    // pg_dump accepte la connection string en argument direct.
    const child = spawn('pg_dump', ['--no-owner', '--no-privileges', env.DATABASE_URL], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PGPASSWORD: '' },
    });

    let headersSent = false;
    const stderrChunks: Buffer[] = [];

    child.stderr.on('data', (chunk: Buffer) => stderrChunks.push(chunk));

    child.stdout.on('data', (chunk: Buffer) => {
      if (!headersSent) {
        headersSent = true;
        res.setHeader('Content-Type', 'application/sql; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      }
      res.write(chunk);
    });

    child.on('error', (err) => {
      logger.error({ err }, 'pg_dump introuvable ou échec de spawn');
      if (!headersSent) {
        res.status(500).json({
          error: {
            code: 'PG_DUMP_UNAVAILABLE',
            message:
              "Binaire `pg_dump` introuvable sur le serveur. Installer postgresql-client (Linux/Mac) ou postgresql tools (Windows) sur l'hôte du backend.",
          },
        });
      } else {
        res.end();
      }
    });

    child.on('close', (code) => {
      if (code !== 0) {
        const stderr = Buffer.concat(stderrChunks).toString('utf-8');
        logger.error({ code, stderr }, 'pg_dump terminé avec un code non-zéro');
        if (!headersSent) {
          res.status(500).json({
            error: { code: 'PG_DUMP_FAILED', message: stderr.slice(0, 500) || `Exit code ${code}` },
          });
        } else {
          // Trop tard pour changer le status, on coupe la connexion
          res.end();
        }
        return;
      }
      if (!headersSent) {
        // pg_dump n'a rien sorti — situation anormale
        res.status(500).json({ error: { code: 'PG_DUMP_EMPTY', message: 'pg_dump n\'a produit aucune donnée' } });
        return;
      }
      res.end();
    });
  } catch (err) {
    next(err);
  }
});
