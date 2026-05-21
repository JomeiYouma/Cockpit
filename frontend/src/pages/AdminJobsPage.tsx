import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Play, CheckCircle2, AlertCircle, Clock, Cog } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardTitle } from '@/components/ui/Card';
import { FullScreenLoading } from '@/components/ui/LoadingSkeleton';
import { useMe } from '@/hooks/useAuth';
import { useJobsList, useRunJob } from '@/hooks/useJobs';
import { formatDateTime, formatRelative } from '@/lib/format';
import { toast } from '@/lib/toast';
import type { JobStatus } from '@/api/jobs';

const JOB_LABELS: Record<string, string> = {
  genererActions: 'Génération automatique des actions',
  syncSendy: 'Synchronisation Sendy',
  alerteRetard: 'Alerte actions en retard',
  backupDb: 'Backup BDD quotidien',
};

export function AdminJobsPage() {
  const { data: meData, isLoading: meLoading } = useMe();
  const jobsQuery = useJobsList();
  const runMutation = useRunJob();

  if (meLoading) return <FullScreenLoading />;
  if (meData?.user?.role !== 'admin') return <Navigate to="/" replace />;

  const handleRun = async (name: string) => {
    try {
      await runMutation.mutateAsync(name);
      toast.success(`Job ${JOB_LABELS[name] ?? name} exécuté`);
    } catch (err) {
      toast.error('Échec du job', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Jobs automatiques</h1>
        <p className="text-sm text-ink-500">
          Tâches cron qui tournent en arrière-plan. Tu peux les déclencher manuellement.
        </p>
      </div>

      <Card className="border-ink-200 bg-ink-50/50">
        <div className="flex items-start gap-3">
          <Cog className="mt-0.5 h-5 w-5 text-ink-500" />
          <div className="text-sm text-ink-700">
            <strong>Comment ça marche.</strong> Les jobs tournent automatiquement selon une
            planification cron. La dernière exécution (cron ou manuelle) est tracée dans le journal
            d'audit. Si un job est en erreur, déclenche-le manuellement après avoir corrigé pour
            confirmer.
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        {jobsQuery.data?.jobs.map((job) => (
          <JobCard
            key={job.job}
            job={job}
            onRun={() => handleRun(job.job)}
            running={runMutation.isPending && runMutation.variables === job.job}
          />
        ))}
        {jobsQuery.isLoading ? (
          <div className="text-sm text-ink-500">Chargement…</div>
        ) : null}
      </div>
    </div>
  );
}

function JobCard({
  job,
  onRun,
  running,
}: {
  job: JobStatus;
  onRun: () => void;
  running: boolean;
}) {
  const label = JOB_LABELS[job.job] ?? job.job;
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <CardTitle>{label}</CardTitle>
          <p className="mt-1 text-sm text-ink-600">{job.description}</p>
        </div>
        <Button
          size="sm"
          leftIcon={<Play className="h-4 w-4" />}
          onClick={onRun}
          loading={running}
        >
          Lancer
        </Button>
      </div>

      <div className="grid gap-3 text-sm md:grid-cols-3">
        <Field label="Planification">
          <code className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-xs">
            {job.schedule}
          </code>
        </Field>
        <Field label="Dernière exécution">
          {job.lastRunAt ? (
            <span className="text-ink-700">
              {formatRelative(job.lastRunAt)}
              <span className="text-xs text-ink-400"> · {formatDateTime(job.lastRunAt)}</span>
            </span>
          ) : (
            <span className="text-ink-400">Jamais</span>
          )}
        </Field>
        <Field label="Statut">
          {job.lastStatus === 'ok' ? (
            <Badge tone="success">
              <CheckCircle2 className="mr-1 inline h-3 w-3" />
              OK
            </Badge>
          ) : job.lastStatus === 'error' ? (
            <Badge tone="danger">
              <AlertCircle className="mr-1 inline h-3 w-3" />
              Erreur
            </Badge>
          ) : (
            <Badge tone="neutral">
              <Clock className="mr-1 inline h-3 w-3" />
              En attente
            </Badge>
          )}
          {job.lastTrigger ? (
            <span className="ml-2 text-xs text-ink-500">({job.lastTrigger})</span>
          ) : null}
          {job.lastDurationMs !== null ? (
            <span className="ml-2 text-xs text-ink-500">
              {job.lastDurationMs < 1000
                ? `${job.lastDurationMs} ms`
                : `${(job.lastDurationMs / 1000).toFixed(1)} s`}
            </span>
          ) : null}
        </Field>
      </div>

      {job.lastError ? (
        <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <strong>Erreur :</strong> {job.lastError}
        </div>
      ) : null}

      {job.lastResult && typeof job.lastResult === 'object' ? (
        <pre className="rounded-md border border-ink-200 bg-ink-50 px-3 py-2 text-xs text-ink-700 overflow-x-auto">
          {JSON.stringify(job.lastResult, null, 2)}
        </pre>
      ) : null}
    </Card>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-ink-400">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}
