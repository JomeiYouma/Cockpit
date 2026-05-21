import { useMemo, useState } from 'react';
import { CheckCircle2, CheckSquare, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { ActionForm } from '@/components/actions/ActionForm';
import {
  ActionStatutBadge,
  STATUT_LABEL,
  STATUT_VALUES,
  TYPE_ACTION_LABEL,
} from '@/components/actions/ActionStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import {
  useActionsList,
  useCreateAction,
  useDeleteAction,
  useUpdateAction,
} from '@/hooks/useActions';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { useUsersList } from '@/hooks/useUsers';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';
import type { Action, StatutAction } from '@/types/api';

const PAGE_SIZE = 25;

export function ActionsListPage() {
  const [q, setQ] = useState('');
  const [statutAction, setStatutAction] = useState<StatutAction | ''>('');
  const [responsable, setResponsable] = useState('');
  const [enRetard, setEnRetard] = useState(false);
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Action | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Action | null>(null);

  const projetsQuery = useProjetsForSelect();
  const projetsById = useMemo(() => {
    const m = new Map<number, string>();
    projetsQuery.data?.items.forEach((p) => m.set(p.idProjet, p.nomProjet));
    return m;
  }, [projetsQuery.data]);

  const usersQuery = useUsersList();
  const usersById = useMemo(() => {
    const m = new Map<number, string>();
    usersQuery.data?.users.forEach((u) => m.set(u.idUser, u.nomComplet));
    return m;
  }, [usersQuery.data]);

  const query = useActionsList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    statutAction: (statutAction || undefined) as StatutAction | undefined,
    responsable: responsable ? Number(responsable) : undefined,
    enRetard: enRetard || undefined,
  });

  const createMutation = useCreateAction();
  const updateMutation = useUpdateAction();
  const deleteMutation = useDeleteAction();

  const handleCreate = async (input: Record<string, unknown>) => {
    try {
      await createMutation.mutateAsync(input as Parameters<typeof createMutation.mutateAsync>[0]);
      toast.success('Action créée');
      setCreateOpen(false);
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleUpdate = async (input: Record<string, unknown>) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idAction, patch: input });
      toast.success('Action mise à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.idAction);
      toast.success('Action supprimée');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleQuickComplete = async (action: Action) => {
    try {
      await updateMutation.mutateAsync({
        id: action.idAction,
        patch: { statutAction: 'fait' },
      });
      toast.success('Action marquée comme faite');
    } catch (err) {
      toast.error('Impossible de clôturer', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<Action>[] = [
    {
      key: 'statut',
      header: 'Statut',
      width: '110px',
      cell: (a) => <ActionStatutBadge statut={a.statutAction} />,
    },
    {
      key: 'titre',
      header: 'Action',
      cell: (a) => (
        <div>
          <div className="font-medium text-ink-900">{a.titreAction}</div>
          <div className="mt-0.5 text-xs text-ink-500">{TYPE_ACTION_LABEL[a.typeAction as keyof typeof TYPE_ACTION_LABEL] ?? a.typeAction}</div>
        </div>
      ),
    },
    {
      key: 'projet',
      header: 'Projet',
      cell: (a) =>
        a.projetAssocie ? (
          projetsById.get(a.projetAssocie) ?? `#${a.projetAssocie}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'responsable',
      header: 'Responsable',
      cell: (a) =>
        a.responsable ? (
          usersById.get(a.responsable) ?? `#${a.responsable}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'echeance',
      header: 'Échéance',
      cell: (a) => (
        <span className="text-ink-700">{formatDate(a.dateEcheance)}</span>
      ),
    },
    {
      key: 'priorite',
      header: 'Priorité',
      cell: (a) => <PrioriteBadge priorite={a.priorite} />,
    },
    {
      key: 'actions',
      header: '',
      width: '90px',
      cell: (a) => (
        <div className="flex items-center justify-end gap-1">
          {a.statutAction === 'a_faire' || a.statutAction === 'en_cours' ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                void handleQuickComplete(a);
              }}
              className="rounded p-1 text-ink-400 hover:bg-emerald-50 hover:text-emerald-600"
              aria-label="Marquer comme fait"
              title="Marquer comme fait"
            >
              <CheckCircle2 className="h-4 w-4" />
            </button>
          ) : null}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(a);
            }}
            className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
            aria-label="Supprimer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Actions</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} action${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Nouvelle action
        </Button>
      </div>

      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Titre, description…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[150px]">
          <Select
            value={statutAction}
            onChange={(e) => {
              setStatutAction(e.target.value as StatutAction | '');
              setPage(1);
            }}
          >
            <option value="">Tous statuts</option>
            {STATUT_VALUES.map((s) => (
              <option key={s} value={s}>
                {STATUT_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-[160px]">
          <Select
            value={responsable}
            onChange={(e) => {
              setResponsable(e.target.value);
              setPage(1);
            }}
            disabled={usersQuery.isLoading}
          >
            <option value="">Tous responsables</option>
            {usersQuery.data?.users
              .filter((u) => u.actif)
              .map((u) => (
                <option key={u.idUser} value={u.idUser}>
                  {u.nomComplet}
                </option>
              ))}
          </Select>
        </div>
        <label className="flex h-10 items-center gap-2 text-sm text-ink-700">
          <input
            type="checkbox"
            checked={enRetard}
            onChange={(e) => {
              setEnRetard(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-ink-300 text-brand-600"
          />
          En retard seulement
        </label>
      </div>

      <DataTable<Action>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(a) => a.idAction}
        onRowClick={(a) => setEditing(a)}
        emptyState={
          <EmptyState
            icon={<CheckSquare className="h-8 w-8" />}
            title="Aucune action"
            description="Aucune action ne correspond aux filtres actuels."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Créer la première action
              </Button>
            }
          />
        }
      />

      {query.data && query.data.total > PAGE_SIZE ? (
        <Pagination
          page={query.data.page}
          pageSize={query.data.pageSize}
          total={query.data.total}
          onPageChange={setPage}
        />
      ) : null}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle action"
        size="lg"
      >
        <ActionForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer l'action"
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer l'action"
        size="lg"
      >
        {editing ? (
          <ActionForm
            initial={editing}
            loading={updateMutation.isPending}
            onCancel={() => setEditing(null)}
            onSubmit={handleUpdate}
            submitLabel="Enregistrer"
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Supprimer cette action ?"
        description="L'action sera effacée. L'historique est conservé dans l'audit log."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
