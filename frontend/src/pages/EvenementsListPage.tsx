import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Download, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { EvenementForm } from '@/components/evenements/EvenementForm';
import {
  useCreateEvenement,
  useDeleteEvenement,
  useEvenementsList,
  useUpdateEvenement,
} from '@/hooks/useEvenements';
import { useProjetsForSelect } from '@/hooks/useProjets';
import { evenementsApi } from '@/api/evenements';
import { toast } from '@/lib/toast';
import { formatDate } from '@/lib/format';
import { exportCsv, type CsvColumn } from '@/lib/csvExport';
import type { Evenement } from '@/api/evenements';

const PAGE_SIZE = 25;

function makeEvenementCsvCols(
  projetsById: Map<number, string>,
): CsvColumn<Evenement>[] {
  return [
    { header: 'Nom', value: (e) => e.nomEvenement },
    { header: 'Type', value: (e) => e.typeEvenement },
    { header: 'Date début', value: (e) => e.dateDebut },
    { header: 'Date fin', value: (e) => e.dateFin },
    { header: 'Lieu', value: (e) => e.lieu },
    { header: 'Ville', value: (e) => e.ville },
    { header: 'Organisateur', value: (e) => e.organisateur },
    {
      header: 'Projet',
      value: (e) => (e.projetPrincipal ? projetsById.get(e.projetPrincipal) ?? '' : ''),
    },
    { header: 'Objectif', value: (e) => e.objectif },
    { header: 'Bilan rapide', value: (e) => e.bilanRapide },
    { header: 'Contacts générés', value: (e) => e.nombreContactsGeneres },
  ];
}

export function EvenementsListPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [projetId, setProjetId] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Evenement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Evenement | null>(null);

  const projetsQuery = useProjetsForSelect();
  const projetsById = useMemo(() => {
    const m = new Map<number, string>();
    projetsQuery.data?.items.forEach((p) => m.set(p.idProjet, p.nomProjet));
    return m;
  }, [projetsQuery.data]);

  const query = useEvenementsList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    projetPrincipal: projetId ? Number(projetId) : undefined,
  });

  const createMutation = useCreateEvenement();
  const updateMutation = useUpdateEvenement();
  const deleteMutation = useDeleteEvenement();

  const handleCreate = async (input: Record<string, unknown>) => {
    try {
      await createMutation.mutateAsync(
        input as Parameters<typeof createMutation.mutateAsync>[0],
      );
      toast.success('Événement créé');
      setCreateOpen(false);
    } catch (err) {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleUpdate = async (input: Record<string, unknown>) => {
    if (!editing) return;
    try {
      await updateMutation.mutateAsync({ id: editing.idEvenement, patch: input });
      toast.success('Événement mis à jour');
      setEditing(null);
    } catch (err) {
      toast.error('Mise à jour impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMutation.mutateAsync(deleteTarget.idEvenement);
      toast.success('Événement supprimé');
      setDeleteTarget(null);
    } catch (err) {
      toast.error('Suppression impossible', err instanceof Error ? err.message : 'Erreur');
    }
  };

  const columns: Column<Evenement>[] = [
    {
      key: 'nom',
      header: 'Événement',
      cell: (e) => (
        <div>
          <div className="font-medium text-ink-900">{e.nomEvenement}</div>
          {e.typeEvenement ? (
            <div className="text-xs text-ink-500">{e.typeEvenement}</div>
          ) : null}
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Dates',
      cell: (e) => (
        <span className="text-ink-700">
          {e.dateDebut ? formatDate(e.dateDebut) : '—'}
          {e.dateFin && e.dateFin !== e.dateDebut ? ` → ${formatDate(e.dateFin)}` : ''}
        </span>
      ),
    },
    {
      key: 'lieu',
      header: 'Lieu',
      cell: (e) => (
        <span className="text-ink-700">
          {[e.lieu, e.ville].filter(Boolean).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'projet',
      header: 'Projet',
      cell: (e) =>
        e.projetPrincipal ? (
          projetsById.get(e.projetPrincipal) ?? `#${e.projetPrincipal}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'contacts',
      header: 'Contacts',
      cell: (e) =>
        e.nombreContactsGeneres > 0 ? (
          <Badge tone="success">{e.nombreContactsGeneres}</Badge>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'actions',
      header: '',
      width: '48px',
      cell: (e) => (
        <button
          onClick={(ev) => {
            ev.stopPropagation();
            setDeleteTarget(e);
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
          <h1 className="text-2xl font-semibold text-ink-900">Événements</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} événement${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={async () => {
              try {
                const all = await evenementsApi.list({
                  q: q || undefined,
                  projetPrincipal: projetId ? Number(projetId) : undefined,
                  pageSize: 2000,
                });
                exportCsv('evenements', all.items, makeEvenementCsvCols(projetsById));
              } catch {
                toast.error('Export impossible');
              }
            }}
          >
            Exporter CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Nouvel événement
          </Button>
        </div>
      </div>

      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Rechercher un nom, lieu, organisateur…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[200px]">
          <Select
            value={projetId}
            onChange={(e) => {
              setProjetId(e.target.value);
              setPage(1);
            }}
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

      <DataTable<Evenement>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(e) => e.idEvenement}
        onRowClick={(e) => navigate(`/evenements/${e.idEvenement}`)}
        emptyState={
          <EmptyState
            icon={<Calendar className="h-8 w-8" />}
            title="Aucun événement"
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Créer le premier événement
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
        title="Nouvel événement"
        size="lg"
      >
        <EvenementForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitLabel="Créer l'événement"
        />
      </Modal>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title="Éditer l'événement"
        size="lg"
      >
        {editing ? (
          <EvenementForm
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
        title="Supprimer cet événement ?"
        description="L'historique est conservé dans l'audit log."
        confirmLabel="Supprimer"
        tone="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
