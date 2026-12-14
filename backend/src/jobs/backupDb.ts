import { spawn } from 'node:child_process';
import { createWriteStream, promises as fs } from 'node:fs';
import * as path from 'node:path';
import { env } from '../config/env';
import { logger } from '../config/logger';

interface BackupResult {
  enabled: boolean;
  filename?: string;
  sizeBytes?: number;
  durationMs?: number;
  prunedCount?: number;
  skipReason?: string;
  error?: string;
}

/**
 * Daily pg_dump to BACKUP_DIR, with retention (dumps older than
 * BACKUP_RETENTION_DAYS are deleted).
 *
 * If BACKUP_DIR is not configured, the job returns immediately.
 * To enable it in production: set `BACKUP_DIR=/var/backups/crm` and make sure
 * `pg_dump` is installed on the backend host.
 */
export async function backupDb(): Promise<BackupResult> {
  if (!env.BACKUP_DIR) {
    return { enabled: false, skipReason: 'BACKUP_DIR non configuré' };
  }

  const startedAt = Date.now();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `crm_a21_${stamp}.sql`;
  const fullPath = path.join(env.BACKUP_DIR, filename);

  try {
    await fs.mkdir(env.BACKUP_DIR, { recursive: true });
  } catch (err) {
    return {
      enabled: true,
      error: `Création du dossier impossible : ${(err as Error).message}`,
    };
  }

  // Run pg_dump and stream its output to the file.
  await new Promise<void>((resolve, reject) => {
    const child = spawn('pg_dump', ['--no-owner', '--no-privileges', env.DATABASE_URL], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const out = createWriteStream(fullPath);
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8');
    });
    child.stdout.pipe(out);
    child.on('error', (err) => {
      out.destroy();
      reject(new Error(`pg_dump introuvable ou échec : ${err.message}`));
    });
    child.on('close', (code) => {
      out.end();
      if (code !== 0) reject(new Error(stderr.slice(0, 500) || `Exit ${code}`));
      else resolve();
    });
  });

  const stat = await fs.stat(fullPath);

  // Pruning: delete files older than the retention period.
  const cutoff = Date.now() - env.BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let prunedCount = 0;
  try {
    const entries = await fs.readdir(env.BACKUP_DIR);
    for (const name of entries) {
      if (!name.startsWith('crm_a21_') || !name.endsWith('.sql')) continue;
      const p = path.join(env.BACKUP_DIR, name);
      const s = await fs.stat(p);
      if (s.mtimeMs < cutoff) {
        await fs.unlink(p);
        prunedCount++;
      }
    }
  } catch (err) {
    logger.warn({ err }, 'Backup pruning failed (non-blocking)');
  }

  const result: BackupResult = {
    enabled: true,
    filename,
    sizeBytes: stat.size,
    durationMs: Date.now() - startedAt,
    prunedCount,
  };
  logger.info(result, 'Database backup finished');
  return result;
}
