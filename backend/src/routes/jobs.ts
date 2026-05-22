import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireRole } from '../middleware/requireRole';
import { genererTachesDepuisInteractions } from '../jobs/genererTachesDepuisInteractions';
import { alerteTachesRetard } from '../jobs/alerteTachesRetard';
import { backupDb } from '../jobs/backupDb';
import { syncInboxes } from '../jobs/syncInboxes';
import { digestQuotidien } from '../jobs/digestQuotidien';
import { runWithAudit } from '../jobs/runWithAudit';
import { JOB_DESCRIPTIONS, SCHEDULE } from '../jobs/scheduler';
import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';

export const jobsRouter = Router();

jobsRouter.use(authRequired, requireRole('admin'));

interface JobStatusRow {
  job: string;
  description: string;
  schedule: string;
  lastRunAt: string | null;
  lastStatus: 'ok' | 'error' | null;
  lastTrigger: 'cron' | 'manual' | null;
  lastDurationMs: number | null;
  lastResult: unknown;
  lastError: string | null;
}

/** Liste les jobs avec leur dernière exécution (audit_log type=job.run). */
jobsRouter.get('/', async (_req, res, next) => {
  try {
    const lastRunsRes = await pool.query(`
      SELECT DISTINCT ON (payload->>'job')
        payload->>'job'      AS job,
        date_event           AS last_run_at,
        payload->>'status'   AS last_status,
        payload->>'trigger'  AS last_trigger,
        (payload->>'durationMs')::INT AS last_duration_ms,
        payload->'result'    AS last_result,
        payload->>'error'    AS last_error
      FROM audit_log
      WHERE type_event = 'job.run'
      ORDER BY payload->>'job', date_event DESC
    `);
    const byJob = new Map(rowsToCamel<JobStatusRow>(lastRunsRes.rows).map((r) => [r.job, r]));

    const jobs: JobStatusRow[] = (Object.keys(SCHEDULE) as Array<keyof typeof SCHEDULE>).map(
      (name) => {
        const last = byJob.get(name);
        return {
          job: name,
          description: JOB_DESCRIPTIONS[name],
          schedule: SCHEDULE[name],
          lastRunAt: last?.lastRunAt ?? null,
          lastStatus: last?.lastStatus ?? null,
          lastTrigger: last?.lastTrigger ?? null,
          lastDurationMs: last?.lastDurationMs ?? null,
          lastResult: last?.lastResult ?? null,
          lastError: last?.lastError ?? null,
        };
      },
    );

    res.json({ jobs });
  } catch (err) {
    next(err);
  }
});

const JOB_FNS: Record<string, () => Promise<unknown>> = {
  genererTaches: genererTachesDepuisInteractions,
  syncInboxes: syncInboxes,
  digestQuotidien: digestQuotidien,
  alerteRetard: alerteTachesRetard,
  backupDb: backupDb,
};

/** Trigger manuel d'un job. */
jobsRouter.post('/:name/run', async (req, res, next) => {
  try {
    const name = req.params.name;
    const fn = JOB_FNS[name];
    if (!fn) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Job inconnu' } });
      return;
    }
    const result = await runWithAudit(name, fn, {
      trigger: 'manual',
      actorUserId: req.user!.idUser,
    });
    res.json({ ok: result !== null, result });
  } catch (err) {
    next(err);
  }
});
