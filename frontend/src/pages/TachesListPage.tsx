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
import { Download } from 'lucide-react';
import { TacheForm } from '@/components/taches/TacheForm';
import { tachesApi } from '@/api/taches';
import { exportCsv, type CsvColumn } from '@/lib/csvExport';
import {
  TacheStatutBadge,
  STATUT_LABEL,
  STATUT_VALUES,
  TYPE_TACHE_LABEL,
} from '@/components/taches/TacheStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import {
  useTachesList,
  useCreateTache,
  useDeleteTache,
  useUpdateTache,
} from '@/hooks/useTaches';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { useUsersList } from '@/hooks/useUsers';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';
import type { StatutTache, Tache } from '@/types/api';

const PAGE_SIZE = 25;

const TACHE_CSV_COLS: CsvColumn<Tache>[] = [
  { header: 'Titre', value: (t) => t.titreTache },
  { header: 'Type', value: (t) => t.typeTache },
  { header: 'Statut', value: (t) => t.statutTache },
  { header: 'Priorité', value: (t) => t.priorite },
  { header: 'Échéance', value: (t) => t.dateEcheance },
  { header: 'Récurrence', value: (t) => t.recurrence },
  { header: 'Description', value: (t) => t.description },
];

export function TachesListPage() {
  const [q, setQ] = useState('');
  const [statutTache, setStatutTache] = useState<StatutTache | ''>('');
  const [responsable, setResponsable] = useState('');
  const [enRetard, setEnRetard] = useState(false);
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Tache | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tache | null>(null);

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

  const query = useTachesList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    statutTache: (statutTache || undefined) as StatutTache | undefined,
    responsable: responsable ? Number(responsable) : undefined,
    enRetard: enRetard || undefined,
  });

  const createMutation = useCreateTache();
  const updateMutation = useUpdateTache();
  const deleteMutation = useDeleteTache();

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

  const handleUpdate = async (input: Record<string, unknown>) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idTache, patch: input });
      toast.success('Tâche mise à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.idTache);
      toast.success('Tâche supprimée');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleQuickComplete = async (tache: Tache) => {
    try {
      await updateMutation.mutateAsync({
        id: tache.idTache,
        patch: { statutTache: 'fait' },
      });
      toast.success('Tâche marquée comme faite');
    } catch (err) {
      toast.error('Impossible de clôturer', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<Tache>[] = [
    {
      key: 'statut',
      header: 'Statut',
      width: '110px',
      cell: (t) => <TacheStatutBadge statut={t.statutTache} />,
    },
    {
      key: 'titre',
      header: 'Tâche',
      cell: (t) => (
        <div>
          <div className="font-medium text-ink-900">{t.titreTache}</div>
          <div className="mt-0.5 text-xs text-ink-500">
            {TYPE_TACHE_LABEL[t.typeTache] ?? t.typeTache}
          </div>
        </div>
      ),
    },
    {
      key: 'projet',
      header: 'Projet',
      cell: (t) =>
        t.projetAssocie ? (
          projetsById.get(t.projetAssocie) ?? `#${t.projetAssocie}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'responsable',
      header: 'Responsable',
      cell: (t) =>
        t.responsable ? (
          usersById.get(t.responsable) ?? `#${t.responsable}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'echeance',
      header: 'Échéance',
      cell: (t) => (
        <span className="text-ink-700">{formatDate(t.dateEcheance)}</span>
      ),
    },
    {
      key: 'priorite',
      header: 'Priorité',
      cell: (t) => <PrioriteBadge priorite={t.priorite} />,
    },
    {
      key: 'actions',
      header: '',
      width: '90px',
      cell: (t) => (
        <div className="flex items-center justify-end gap-1">
          {t.statutTache === 'a_faire' || t.statutTache === 'en_cours' ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                void handleQuickComplete(t);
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
              setDeleteTarget(t);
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
          <h1 className="text-2xl font-semibold text-ink-900">Tâches</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} tâche${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={async () => {
              try {
                const all = await tachesApi.list({
                  q: q || undefined,
                  statutTache: (statutTache || undefined) as StatutTache | undefined,
                  responsable: responsable ? Number(responsable) : undefined,
                  enRetard: enRetard || undefined,
                  pageSize: 1000,
                });
                exportCsv('taches', all.items, TACHE_CSV_COLS);
              } catch {
                toast.error('Export impossible');
              }
            }}
          >
            CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Nouvelle tâche
          </Button>
        </div>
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
            value={statutTache}
            onChange={(e) => {
              setStatutTache(e.target.value as StatutTache | '');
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

      <DataTable<Tache>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(t) => t.idTache}
        onRowClick={(t) => setEditing(t)}
        emptyState={
          <EmptyState
            icon={<CheckSquare className="h-8 w-8" />}
            title="Aucune tâche"
            description="Aucune tâche ne correspond aux filtres actuels."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Créer la première tâche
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
        title="Nouvelle tâche"
        size="lg"
      >
        <TacheForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer la tâche"
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer la tâche"
        size="lg"
      >
        {editing ? (
          <TacheForm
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
        title="Supprimer cette tâche ?"
        description="La tâche sera effacée. L'historique est conservé dans l'audit log."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
