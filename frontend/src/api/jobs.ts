import { apiGet, apiPost } from './client';

export interface JobStatus {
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

export const jobsApi = {
  list: () => apiGet<{ jobs: JobStatus[] }>('/api/jobs'),
  run: (name: string) =>
    apiPost<{ ok: boolean; result: unknown }>(`/api/jobs/${name}/run`),
};
