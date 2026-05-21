import { useState } from 'react';
import { CheckCircle2, CheckSquare, Plus } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { TacheStatutBadge } from '@/components/taches/TacheStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import { TacheForm } from '@/components/taches/TacheForm';
import { useCreateTache, useTachesList, useUpdateTache } from '@/hooks/useTaches';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';

interface Props {
  organisationId: number;
}

export function OrganisationTachesSection({ organisationId }: Props) {
  const query = useTachesList({ organisationAssociee: organisationId, pageSize: 50 });
  const updateMutation = useUpdateTache();
  const createMutation = useCreateTache();
  const [createOpen, setCreateOpen] = useState(false);

  const items = query.data?.items ?? [];

  const handleComplete = async (id: number) => {
    try {
      await updateMutation.mutateAsync({ id, patch: { statutTache: 'fait' } });
      toast.success('Tâche marquée comme faite');
    } catch (err) {
      toast.error('Impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleCreate = async (input: Record<string, unknown>) => {
    try {
      await createMutation.mutateAsync(
        input as unknown as Parameters<typeof createMutation.mutateAsync>[0],
      );
      toast.success('Tâche créée');
      setCreateOpen(false);
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink-900">
          Tâches{' '}
          {!query.isLoading ? <Badge tone="neutral">{items.length}</Badge> : null}
        </h3>
        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setCreateOpen(true)}
        >
          Nouvelle tâche
        </Button>
      </div>

      {query.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="h-8 w-8" />}
          title="Aucune tâche"
          description="Les tâches liées à cette organisation s'afficheront ici."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((t) => (
            <li key={t.idTache} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <TacheStatutBadge statut={t.statutTache} />
                  <PrioriteBadge priorite={t.priorite} />
                  {t.dateEcheance ? (
                    <span className="text-xs text-ink-500">
                      Échéance : {formatDate(t.dateEcheance)}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 text-sm font-medium text-ink-900">{t.titreTache}</div>
              </div>
              {t.statutTache === 'a_faire' || t.statutTache === 'en_cours' ? (
                <button
                  onClick={() => handleComplete(t.idTache)}
                  className="rounded p-1 text-ink-400 hover:bg-emerald-50 hover:text-emerald-600"
                  title="Marquer comme fait"
                >
                  <CheckCircle2 className="h-5 w-5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle tâche"
        size="lg"
      >
        <TacheForm
          defaultContext={{ organisationAssociee: organisationId }}
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer la tâche"
        />
      </Modal>
    </Card>
  );
}
