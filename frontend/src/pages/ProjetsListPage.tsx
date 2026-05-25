import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FolderKanban, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { ProjetForm } from '@/components/projets/ProjetForm';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import { useCreateProjet, useProjetsList } from '@/hooks/useProjets';
import { projetsApi } from '@/api/projets';
import { toast } from '@/lib/toast';
import { ApiError } from '@/api/client';
import { formatDate } from '@/lib/format';
import { exportCsv, type CsvColumn } from '@/lib/csvExport';
import type { Projet } from '@/types/api';

const PAGE_SIZE = 25;

const PROJET_CSV_COLS: CsvColumn<Projet>[] = [
  { header: 'Nom', value: (p) => p.nomProjet },
  { header: 'Code', value: (p) => p.codeProjet },
  { header: 'Type', value: (p) => p.typeProjet },
  { header: 'Phase', value: (p) => p.phaseProjet },
  { header: 'Priorité', value: (p) => p.priorite },
  { header: 'Date début', value: (p) => p.dateDebut },
  { header: 'Date fin', value: (p) => p.dateFin },
  { header: 'Publics cibles', value: (p) => p.publicsCibles },
  { header: 'Lien dossier', value: (p) => p.lienDossier },
  { header: 'Description courte', value: (p) => p.descriptionCourte },
  { header: 'Actif', value: (p) => p.actif },
  { header: 'Créé le', value: (p) => p.dateCreation },
];

export function ProjetsListPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [actif, setActif] = useState<'true' | 'false' | 'all'>('true');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const query = useProjetsList({
    page,
    pageSize: PAGE_SIZE,
    q: q || undefined,
    actif: actif === 'all' ? 'all' : actif === 'true',
  });

  const createMutation = useCreateProjet();

  const handleSubmit = async (input: Record<string, unknown>) => {
    try {
      const result = await createMutation.mutateAsync(input as Parameters<typeof createMutation.mutateAsync>[0]);
      toast.success('Projet créé', result.projet.nomProjet);
      setCreateOpen(false);
      navigate(`/projets/${result.projet.idProjet}`);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Erreur';
      toast.error('Création impossible', message);
    }
  };

  const columns: Column<Projet>[] = [
    {
      key: 'nom',
      header: 'Projet',
      cell: (p) => (
        <div>
          <div className="font-medium text-ink-900">{p.nomProjet}</div>
          <div className="text-xs text-ink-500">{p.codeProjet}</div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Phase',
      cell: (p) => p.phaseProjet || <span className="text-ink-400">—</span>,
    },
    {
      key: 'priorite',
      header: 'Priorité',
      cell: (p) => <PrioriteBadge priorite={p.priorite} />,
    },
    {
      key: 'debut',
      header: 'Début',
      cell: (p) => <span className="text-ink-600">{formatDate(p.dateDebut)}</span>,
    },
    {
      key: 'actif',
      header: 'État',
      cell: (p) =>
        p.actif ? (
          <Badge tone="success">Actif</Badge>
        ) : (
          <Badge tone="danger">Désactivé</Badge>
        ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Projets</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} projet${query.data.total > 1 ? 's' : ''}`
              : 'Chargement…'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={async () => {
              try {
                const all = await projetsApi.list({
                  q: q || undefined,
                  actif: actif === 'all' ? 'all' : actif === 'true',
                  pageSize: 2000,
                });
                exportCsv('projets', all.items, PROJET_CSV_COLS);
              } catch {
                toast.error('Export impossible');
              }
            }}
          >
            Exporter CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Nouveau projet
          </Button>
        </div>
      </div>

      <div className="card-base flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-[220px] flex-1">
          <Input
            placeholder="Rechercher un projet…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="min-w-[140px]">
          <Select
            value={actif}
            onChange={(e) => {
              setActif(e.target.value as 'true' | 'false' | 'all');
              setPage(1);
            }}
          >
            <option value="true">Actifs uniquement</option>
            <option value="false">Désactivés</option>
            <option value="all">Tous</option>
          </Select>
        </div>
      </div>

      <DataTable<Projet>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(p) => p.idProjet}
        onRowClick={(p) => navigate(`/projets/${p.idProjet}`)}
        emptyState={
          <EmptyState
            icon={<FolderKanban className="h-8 w-8" />}
            title="Aucun projet"
            description="Aucun projet ne correspond aux filtres actuels."
            action={
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
                Créer un projet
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
        title="Nouveau projet"
        size="lg"
      >
        <ProjetForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={handleSubmit}
          submitLabel="Créer le projet"
        />
      </Modal>
    </div>
  );
}
