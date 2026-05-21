import { CheckCircle2, CheckSquare } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { ActionStatutBadge } from '@/components/actions/ActionStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import { useActionsList, useUpdateAction } from '@/hooks/useActions';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';

export function ContactActionsTab({ contactId }: { contactId: number }) {
  const query = useActionsList({ contactAssocie: contactId, pageSize: 50 });
  const updateMutation = useUpdateAction();

  const handleComplete = async (id: number) => {
    try {
      await updateMutation.mutateAsync({ id, patch: { statutAction: 'fait' } });
      toast.success('Action marquée comme faite');
    } catch (err) {
      toast.error('Impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  if (!query.data?.items.length) {
    return (
      <EmptyState
        icon={<CheckSquare className="h-8 w-8" />}
        title="Aucune action"
        description="Les actions liées à ce contact s'afficheront ici."
      />
    );
  }

  return (
    <ul className="divide-y divide-ink-200">
      {query.data.items.map((a) => (
        <li key={a.idAction} className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ActionStatutBadge statut={a.statutAction} />
              <PrioriteBadge priorite={a.priorite} />
              {a.dateEcheance ? (
                <span className="text-xs text-ink-500">
                  Échéance : {formatDate(a.dateEcheance)}
                </span>
              ) : null}
            </div>
            <div className="mt-1 text-sm font-medium text-ink-900">{a.titreAction}</div>
            {a.descriptionAction ? (
              <p className="mt-1 line-clamp-2 text-xs text-ink-600">{a.descriptionAction}</p>
            ) : null}
          </div>
          {a.statutAction === 'a_faire' || a.statutAction === 'en_cours' ? (
            <button
              onClick={() => handleComplete(a.idAction)}
              className="rounded p-1 text-ink-400 hover:bg-emerald-50 hover:text-emerald-600"
              title="Marquer comme fait"
            >
              <CheckCircle2 className="h-5 w-5" />
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
