import { useMemo, useState } from 'react';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { InteractionForm } from '@/components/interactions/InteractionForm';
import {
  TYPE_LABEL,
  TYPE_VALUES,
  TypeInteractionBadge,
} from '@/components/interactions/TypeInteractionBadge';
import {
  useCreateInteraction,
  useDeleteInteraction,
  useInteractionsList,
  useUpdateInteraction,
} from '@/hooks/useInteractions';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { toast } from '@/lib/toast';
import { formatDateTime } from '@/lib/format';
import type { Interaction } from '@/types/api';
import type { TypeInteraction } from '@/api/interactions';

const PAGE_SIZE = 25;

export function InteractionsListPage() {
  const [q, setQ] = useState('');
  const [typeInteraction, setTypeInteraction] = useState<TypeInteraction | ''>('');
  const [projetId, setProjetId] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Interaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Interaction | null>(null);

  const orgsQuery = useOrganisationsForSelect();
  const orgsById = useMemo(() => {
    const m = new Map<number, string>();
    orgsQuery.data?.items.forEach((o) => m.set(o.idOrganisation, o.nomOrganisation));
    return m;
  }, [orgsQuery.data]);

  const projetsQuery = useProjetsForSelect();
  const projetsById = useMemo(() => {
    const m = new Map<number, string>();
    projetsQuery.data?.items.forEach((p) => m.set(p.idProjet, p.nomProjet));
    return m;
  }, [projetsQuery.data]);

  const query = useInteractionsList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    typeInteraction: (typeInteraction || undefined) as TypeInteraction | undefined,
    projetPrincipal: projetId ? Number(projetId) : undefined,
  });

  const createMutation = useCreateInteraction();
  const updateMutation = useUpdateInteraction();
  const deleteMutation = useDeleteInteraction();

  const handleCreate = async (input: Record<string, unknown>) => {
    try {
      await createMutation.mutateAsync(input as Parameters<typeof createMutation.mutateAsync>[0]);
      toast.success('Interaction enregistrée');
      setCreateOpen(false);
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleUpdate = async (input: Record<string, unknown>) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idInteraction, patch: input });
      toast.success('Interaction mise à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.idInteraction);
      toast.success('Interaction supprimée');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<Interaction>[] = [
    {
      key: 'date',
      header: 'Date',
      width: '160px',
      cell: (i) => (
        <span className="text-ink-700">{formatDateTime(i.dateInteraction)}</span>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (i) => <TypeInteractionBadge type={i.typeInteraction as TypeInteraction} />,
    },
    {
      key: 'titre',
      header: 'Titre',
      cell: (i) => (
        <div>
          <div className="font-medium text-ink-900">{i.titreInteraction}</div>
          {i.resume ? (
            <div className="mt-0.5 line-clamp-1 text-xs text-ink-500">{i.resume}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'projet',
      header: 'Projet',
      cell: (i) =>
        i.projetPrincipal ? (
          projetsById.get(i.projetPrincipal) ?? `#${i.projetPrincipal}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'orga',
      header: 'Organisation',
      cell: (i) =>
        i.organisationPrincipale ? (
          orgsById.get(i.organisationPrincipale) ?? `#${i.organisationPrincipale}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'suite',
      header: 'Suite',
      cell: (i) =>
        i.suiteADonner ? (
          <Badge tone="warning">Suite</Badge>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      cell: (i) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setDeleteTarget(i);
          }}
          className="rounded p-1 text-ink-400 hover:bg-red-50 hover:text-red-600"
          aria-label="Supprimer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Interactions</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} interaction${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
          Nouvelle interaction
        </Button>
      </div>

      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Titre, résumé, suite à donner…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[180px]">
          <Select
            value={typeInteraction}
            onChange={(e) => {
              setTypeInteraction(e.target.value as TypeInteraction | '');
              setPage(1);
            }}
          >
            <option value="">Tous les types</option>
            {TYPE_VALUES.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </Select>
        </div>
        <div className="min-w-[180px]">
          <Select
            value={projetId}
            onChange={(e) => {
              setProjetId(e.target.value);
              setPage(1);
            }}
            disabled={projetsQuery.isLoading}
          >
            <option value="">Tous projets</option>
            {projetsQuery.data?.items.map((p) => (
              <option key={p.idProjet} value={p.idProjet}>
                {p.nomProjet}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <DataTable<Interaction>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(i) => i.idInteraction}
        onRowClick={(i) => setEditing(i)}
        emptyState={
          <EmptyState
            icon={<MessageSquare className="h-8 w-8" />}
            title="Aucune interaction"
            description="Aucune interaction ne correspond aux filtres actuels."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Logguer la première interaction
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
        title="Nouvelle interaction"
        size="lg"
      >
        <InteractionForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Logguer"
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer l'interaction"
        size="lg"
      >
        {editing ? (
          <InteractionForm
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
        title="Supprimer cette interaction ?"
        description="L'historique est conservé dans l'audit log, mais la ligne disparaît du fil métier."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
