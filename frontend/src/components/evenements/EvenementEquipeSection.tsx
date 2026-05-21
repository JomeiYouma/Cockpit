import { useMemo, useState } from 'react';
import { Plus, Trash2, UserCircle2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import {
  useAttachEquipe,
  useDetachEquipe,
  useEvenementEquipe,
} from '@/hooks/useEvenementEquipe';
import { useUsersList } from '@/hooks/useUsers';
import { toast } from '@/lib/toast';
import type { EvenementEquipeLink } from '@/api/evenements';

interface Props {
  evenementId: number;
}

export function EvenementEquipeSection({ evenementId }: Props) {
  const equipeQuery = useEvenementEquipe(evenementId);
  const usersQuery = useUsersList();
  const attachMutation = useAttachEquipe(evenementId);
  const detachMutation = useDetachEquipe(evenementId);

  const [attachOpen, setAttachOpen] = useState(false);
  const [detachTarget, setDetachTarget] = useState<EvenementEquipeLink | null>(null);

  const equipeIds = useMemo(
    () => new Set((equipeQuery.data?.items ?? []).map((l) => l.userInterne)),
    [equipeQuery.data],
  );

  const availableUsers = useMemo(
    () =>
      (usersQuery.data?.users ?? []).filter((u) => u.actif && !equipeIds.has(u.idUser)),
    [usersQuery.data, equipeIds],
  );

  const handleAttach = async (userId: number, label: string) => {
    try {
      await attachMutation.mutateAsync(userId);
      toast.success('Ajouté à l\'équipe', label);
    } catch (err) {
      toast.error('Impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDetach = async () => {
    if (!detachTarget) return;
    try {
      await detachMutation.mutateAsync(detachTarget.idEvenementEquipe);
      toast.success('Retiré de l\'équipe');
      setDetachTarget(null);
    } catch (err) {
      toast.error('Impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const items = equipeQuery.data?.items ?? [];

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink-900">
          Équipe Atelier 21 présente{' '}
          {!equipeQuery.isLoading ? <Badge tone="neutral">{items.length}</Badge> : null}
        </h3>
        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setAttachOpen(true)}
          disabled={availableUsers.length === 0}
        >
          Ajouter
        </Button>
      </div>

      {equipeQuery.isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<UserCircle2 className="h-8 w-8" />}
          title="Personne pour l'instant"
          description="Ajoute les membres de l'équipe qui étaient (ou seront) présents."
        />
      ) : (
        <ul className="divide-y divide-ink-200">
          {items.map((link) => (
            <li
              key={link.idEvenementEquipe}
              className="flex items-center justify-between gap-3 py-2"
            >
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                  <UserCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-ink-900">
                    {link.user.nomComplet}
                  </div>
                  <div className="text-xs text-ink-500">{link.user.email}</div>
                </div>
                {link.user.role === 'admin' ? <Badge tone="brand">admin</Badge> : null}
              </div>
              <button
                onClick={() => setDetachTarget(link)}
                className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
                aria-label="Retirer de l'équipe"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={attachOpen}
        onClose={() => setAttachOpen(false)}
        title="Ajouter à l'équipe présente"
        size="sm"
      >
        {availableUsers.length === 0 ? (
          <p className="text-sm text-ink-500">Tous les membres actifs sont déjà ajoutés.</p>
        ) : (
          <ul className="divide-y divide-ink-200">
            {availableUsers.map((u) => (
              <li key={u.idUser} className="flex items-center justify-between gap-3 py-2">
                <div>
                  <div className="text-sm font-medium text-ink-900">{u.nomComplet}</div>
                  <div className="text-xs text-ink-500">{u.email}</div>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleAttach(u.idUser, u.nomComplet)}
                  loading={attachMutation.isPending}
                >
                  Ajouter
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <ConfirmDialog
        open={detachTarget !== null}
        onClose={() => setDetachTarget(null)}
        onConfirm={handleDetach}
        title="Retirer de l'équipe ?"
        confirmLabel="Retirer"
        tone="danger"
        loading={detachMutation.isPending}
      />
    </Card>
  );
}
