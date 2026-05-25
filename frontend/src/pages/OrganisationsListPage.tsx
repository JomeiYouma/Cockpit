import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Download, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import {
  OrganisationFilters,
  INITIAL_FILTERS,
  type OrganisationsFilterState,
} from '@/components/organisations/OrganisationFilters';
import { OrganisationForm } from '@/components/organisations/OrganisationForm';
import { OrganisationTypeBadge } from '@/components/organisations/OrganisationTypeBadge';
import { OrganisationDedupDialog } from '@/components/organisations/OrganisationDedupDialog';
import {
  useCreateOrganisation,
  useOrganisationsList,
} from '@/hooks/useOrganisations';
import { organisationsApi } from '@/api/organisations';
import { toast } from '@/lib/toast';
import { ApiError } from '@/api/client';
import { exportCsv, type CsvColumn } from '@/lib/csvExport';
import type { Organisation, TypeOrganisation } from '@/types/api';

const PAGE_SIZE = 25;

const ORGANISATION_CSV_COLS: CsvColumn<Organisation>[] = [
  { header: 'Nom', value: (o) => o.nomOrganisation },
  { header: 'Type', value: (o) => o.typeOrganisation },
  { header: 'Ville', value: (o) => o.ville },
  { header: 'Pays', value: (o) => o.pays },
  { header: 'Territoire', value: (o) => o.territoire },
  { header: 'Site web', value: (o) => o.siteWeb },
  { header: 'Description', value: (o) => o.description },
  { header: 'Actif', value: (o) => o.actif },
  { header: 'Créé le', value: (o) => o.dateCreation },
];

export function OrganisationsListPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<OrganisationsFilterState>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [dedupMatches, setDedupMatches] = useState<Organisation[] | null>(null);
  const [pendingInput, setPendingInput] = useState<Record<string, unknown> | null>(null);

  const query = useOrganisationsList({
    page,
    pageSize: PAGE_SIZE,
    q: filters.q || undefined,
    typeOrganisation: (filters.typeOrganisation || undefined) as
      | TypeOrganisation
      | undefined,
    actif: filters.actif === 'all' ? 'all' : filters.actif === 'true',
  });

  const createMutation = useCreateOrganisation();

  const handleSubmit = async (input: Record<string, unknown>, force = false) => {
    try {
      const result = await createMutation.mutateAsync({ input, force });
      toast.success('Organisation créée', result.organisation.nomOrganisation);
      setCreateOpen(false);
      setDedupMatches(null);
      setPendingInput(null);
      navigate(`/organisations/${result.organisation.idOrganisation}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT' && err.details) {
        const details = err.details as { match?: Organisation[] };
        if (details.match?.length) {
          setDedupMatches(details.match);
          setPendingInput(input);
          return;
        }
      }
      toast.error(
        'Création impossible',
        err instanceof Error ? err.message : 'Erreur inconnue',
      );
    }
  };

  const columns: Column<Organisation>[] = [
    {
      key: 'nom',
      header: 'Nom',
      cell: (o) => (
        <div className="font-medium text-ink-900">{o.nomOrganisation}</div>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (o) => <OrganisationTypeBadge type={o.typeOrganisation} />,
    },
    {
      key: 'ville',
      header: 'Ville',
      cell: (o) => (
        <span className="text-ink-700">
          {[o.ville, o.pays].filter(Boolean).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'site',
      header: 'Site web',
      cell: (o) =>
        o.siteWeb ? (
          <a
            href={o.siteWeb}
            target="_blank"
            rel="noopener noreferrer"
            className="text-brand-700 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {o.siteWeb.replace(/^https?:\/\//, '')}
          </a>
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Organisations</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} organisation${query.data.total > 1 ? 's' : ''} au total`
              : 'Chargement…'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={async () => {
              try {
                const all = await organisationsApi.list({
                  q: filters.q || undefined,
                  typeOrganisation: (filters.typeOrganisation || undefined) as
                    | TypeOrganisation
                    | undefined,
                  actif: filters.actif === 'all' ? 'all' : filters.actif === 'true',
                  pageSize: 2000,
                });
                exportCsv('organisations', all.items, ORGANISATION_CSV_COLS);
              } catch {
                toast.error('Export impossible');
              }
            }}
          >
            Exporter CSV
          </Button>
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
            Nouvelle organisation
          </Button>
        </div>
      </div>

      <OrganisationFilters
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
      />

      <DataTable<Organisation>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(o) => o.idOrganisation}
        onRowClick={(o) => navigate(`/organisations/${o.idOrganisation}`)}
        emptyState={
          <EmptyState
            icon={<Building2 className="h-8 w-8" />}
            title="Aucune organisation"
            description="Aucune organisation ne correspond aux filtres actuels."
            action={
              <Button
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setCreateOpen(true)}
              >
                Créer la première organisation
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
        title="Nouvelle organisation"
        size="lg"
      >
        <OrganisationForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={(input) => handleSubmit(input, false)}
          submitLabel="Créer l'organisation"
        />
      </Modal>

      <OrganisationDedupDialog
        open={dedupMatches !== null}
        matches={dedupMatches ?? []}
        loading={createMutation.isPending}
        onClose={() => {
          setDedupMatches(null);
          setPendingInput(null);
        }}
        onForce={() => {
          if (pendingInput) handleSubmit(pendingInput, true);
        }}
      />
    </div>
  );
}
