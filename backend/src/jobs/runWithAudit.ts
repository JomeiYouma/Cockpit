import { logger } from '../config/logger';
import { auditService } from '../services/auditService';

/**
 * Runs a job and records a `job.run` audit_log entry at the end (success or
 * error). Used by the scheduler and by manual admin triggers to show the
 * latest runs in `/admin/jobs`.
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
    logger.error({ err, job: name }, 'Job error');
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
