import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, ExternalLink, Mail, RefreshCw } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { brevoApi } from '@/api/brevo';
import { toast } from '@/lib/toast';

export function NewsletterPage() {
  const qc = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ['brevo', 'status'],
    queryFn: () => brevoApi.status(),
  });
  const status = statusQuery.data;
  const connected = !!status?.connected;

  const campaignsQuery = useQuery({
    queryKey: ['brevo', 'campaigns'],
    queryFn: () => brevoApi.campaigns(),
    enabled: connected,
  });

  const syncMutation = useMutation({
    mutationFn: () => brevoApi.sync(),
    onSuccess: (data) => {
      toast.success(
        `${data.envoyes} contact${data.envoyes > 1 ? 's' : ''} synchronisé${
          data.envoyes > 1 ? 's' : ''
        } vers Brevo`,
      );
      qc.invalidateQueries({ queryKey: ['brevo'] });
    },
    onError: (err) => {
      toast.error('Sync impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Newsletter</h1>
        <p className="text-sm text-ink-500">
          Synchronise tes contacts consentants vers Brevo pour tes campagnes.
        </p>
      </div>

      {statusQuery.isLoading ? (
        <Skeleton className="h-28 w-full" />
      ) : !status?.configured ? (
        <Card className="bg-amber-50">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-800">
              <p className="font-medium">Brevo non configuré</p>
              <p className="mt-1">
                Ajoute <code className="rounded bg-amber-100 px-1">BREVO_API_KEY</code> dans
                <code className="ml-1 rounded bg-amber-100 px-1">backend/.env</code> (clé
                trouvable dans Brevo → SMTP &amp; API → Clés API), puis redémarre le backend.
              </p>
            </div>
          </div>
        </Card>
      ) : !connected ? (
        <Card className="bg-red-50">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div className="text-sm text-red-800">
              <p className="font-medium">Connexion Brevo échouée</p>
              <p className="mt-1">{status.message}</p>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <span className="text-sm font-medium text-ink-900">
                Connecté à Brevo
              </span>
              {status.email ? <Badge tone="neutral">{status.email}</Badge> : null}
            </div>
            <a
              href="https://app.brevo.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-brand-700 hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Ouvrir Brevo
            </a>
          </div>
          <p className="text-sm text-ink-600">
            La synchronisation pousse vers la liste « Cockpit Newsletter » tous les
            contacts actifs ayant coché le consentement mailing.
          </p>
          <Button
            leftIcon={
              <RefreshCw className={syncMutation.isPending ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            }
            onClick={() => syncMutation.mutate()}
            loading={syncMutation.isPending}
          >
            Synchroniser les contacts
          </Button>
        </Card>
      )}

      {connected ? (
        <Card className="space-y-3">
          <CardTitle>Campagnes récentes</CardTitle>
          {campaignsQuery.isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : !campaignsQuery.data?.campaigns.length ? (
            <EmptyState
              icon={<Mail className="h-8 w-8" />}
              title="Aucune campagne"
              description="Crée tes campagnes directement dans Brevo."
            />
          ) : (
            <ul className="divide-y divide-ink-100">
              {campaignsQuery.data.campaigns.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-ink-900">
                      {c.name}
                    </div>
                    {c.subject ? (
                      <div className="truncate text-xs text-ink-500">{c.subject}</div>
                    ) : null}
                  </div>
                  <Badge tone="neutral">{c.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
