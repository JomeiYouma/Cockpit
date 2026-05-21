import { useState } from 'react';
import { CheckCircle2, CheckSquare, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { TacheStatutBadge } from '@/components/taches/TacheStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import { TacheForm } from '@/components/taches/TacheForm';
import { useCreateTache, useTachesList, useUpdateTache } from '@/hooks/useTaches';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';

export function ContactTachesTab({ contactId }: { contactId: number }) {
  const query = useTachesList({ contactAssocie: contactId, pageSize: 50 });
  const updateMutation = useUpdateTache();
  const createMutation = useCreateTache();
  const [createOpen, setCreateOpen] = useState(false);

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
    <div className="space-y-3">
      <div className="flex justify-end">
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
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : !query.data?.items.length ? (
        <EmptyState
          icon={<CheckSquare className="h-8 w-8" />}
          title="Aucune tâche"
          description="Les tâches liées à ce contact s'afficheront ici."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {query.data.items.map((t) => (
            <li key={t.idTache} className="flex items-start justify-between gap-3 py-3">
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
                {t.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-ink-600">{t.description}</p>
                ) : null}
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
          defaultContext={{ contactAssocie: contactId }}
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer la tâche"
        />
      </Modal>
    </div>
  );
}
