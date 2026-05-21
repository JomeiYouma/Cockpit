import { logger } from '../config/logger';
import { auditService } from '../services/auditService';

/**
 * Exécute un job en enregistrant un audit_log `job.run` à la fin (succès ou
 * erreur). Utilisé par le scheduler et les triggers admin manuels pour donner
 * de la visibilité sur les dernières exécutions dans `/admin/jobs`.
 */
export async function runWithAudit<T>(
  name: string,
  fn: () => Promise<T>,
  opts: { trigger: 'cron' | 'manual'; actorUserId?: number } = { trigger: 'cron' },
): Promise<T | null> {
  const startedAt = Date.now();
  try {
    const result = await fn();
    await auditService.log({
      type: 'job.run',
      actorUserId: opts.actorUserId,
      payload: {
        job: name,
        trigger: opts.trigger,
        status: 'ok',
        durationMs: Date.now() - startedAt,
        result,
      },
    });
    return result;
  } catch (err) {
    logger.error({ err, job: name }, 'Erreur dans un job');
    await auditService.log({
      type: 'job.run',
      actorUserId: opts.actorUserId,
      payload: {
        job: name,
        trigger: opts.trigger,
        status: 'error',
        durationMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : String(err),
      },
    });
    return null;
  }
}
