import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { DataTable, type Column } from '@/components/ui/DataTable';
import {
  ContactFilters,
  INITIAL_FILTERS,
  type ContactsFilterState,
} from '@/components/contacts/ContactFilters';
import { ContactForm } from '@/components/contacts/ContactForm';
import { ContactStatutBadge } from '@/components/contacts/ContactStatutBadge';
import { ContactDedupDialog } from '@/components/contacts/ContactDedupDialog';
import { MergeContactDialog } from '@/components/contacts/MergeContactDialog';
import { useContactsList, useCreateContact } from '@/hooks/useContacts';
import { useOrganisationsForSelect } from '@/hooks/useOrganisations';
import { contactsApi } from '@/api/contacts';
import { toast } from '@/lib/toast';
import { ApiError } from '@/api/client';
import { formatDate } from '@/lib/format';
import { exportCsv, type CsvColumn } from '@/lib/csvExport';
import type { Contact, StatutContact } from '@/types/api';

const PAGE_SIZE = 25;

const CONTACT_CSV_COLS: CsvColumn<Contact>[] = [
  { header: 'Nom complet', value: (c) => c.nomComplet },
  { header: 'Catégorie', value: (c) => c.categorie },
  { header: 'Sous-catégorie', value: (c) => c.sousCategorie },
  { header: 'Email', value: (c) => c.emailPrincipal },
  { header: 'Téléphone', value: (c) => c.telephone },
  { header: 'Fonction', value: (c) => c.fonction },
  { header: 'Statut', value: (c) => c.statutContact },
  { header: 'Créé le', value: (c) => c.dateCreation },
];

export function ContactsListPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<ContactsFilterState>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [dedupMatches, setDedupMatches] = useState<Contact[] | null>(null);
  const [pendingInput, setPendingInput] = useState<Record<string, unknown> | null>(null);
  const [mergeTarget, setMergeTarget] = useState<Contact | null>(null);

  const orgsQuery = useOrganisationsForSelect();
  const orgsById = useMemo(() => {
    const map = new Map<number, string>();
    orgsQuery.data?.items.forEach((o) => map.set(o.idOrganisation, o.nomOrganisation));
    return map;
  }, [orgsQuery.data]);

  const query = useContactsList({
    page,
    pageSize: PAGE_SIZE,
    q: filters.q || undefined,
    categorie: filters.categorie || undefined,
    statutContact: (filters.statutContact || undefined) as StatutContact | undefined,
    organisationPrincipale: filters.organisationPrincipale
      ? Number(filters.organisationPrincipale)
      : undefined,
    actif: filters.actif === 'all' ? 'all' : filters.actif === 'true',
  });

  const createMutation = useCreateContact();

  const handleSubmit = async (input: Record<string, unknown>, force = false) => {
    try {
      const result = await createMutation.mutateAsync({ input, force });
      toast.success('Contact créé', result.contact.nomComplet || result.contact.emailPrincipal || '');
      setCreateOpen(false);
      setDedupMatches(null);
      setPendingInput(null);
      navigate(`/contacts/${result.contact.idContact}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT' && err.details) {
        const details = err.details as { match?: Contact[] };
        if (details.match?.length) {
          setDedupMatches(details.match);
          setPendingInput(input);
          return;
        }
      }
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      toast.error('Création impossible', message);
    }
  };

  const columns: Column<Contact>[] = [
    {
      key: 'nomComplet',
      header: 'Nom',
      cell: (c) => (
        <div className="font-medium text-ink-900">{c.nomComplet || '(sans nom)'}</div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      cell: (c) => <span className="text-ink-700">{c.emailPrincipal ?? '—'}</span>,
    },
    {
      key: 'organisation',
      header: 'Organisation',
      cell: (c) =>
        c.organisationPrincipale ? (
          orgsById.get(c.organisationPrincipale) ?? `#${c.organisationPrincipale}`
        ) : (
          <span className="text-ink-400">—</span>
        ),
    },
    {
      key: 'statut',
      header: 'Statut',
      cell: (c) => <ContactStatutBadge statut={c.statutContact} />,
    },
    {
      key: 'dernierContact',
      header: 'Dernier contact',
      cell: (c) => (
        <span className="text-ink-600">{formatDate(c.dernierContactDate)}</span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Contacts</h1>
          <p className="text-sm text-ink-500">
            {query.data
              ? `${query.data.total} contact${query.data.total > 1 ? 's' : ''} au total`
              : 'Chargement…'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={async () => {
              try {
                const all = await contactsApi.list({
                  q: filters.q || undefined,
                  categorie: filters.categorie || undefined,
                  statutContact: (filters.statutContact || undefined) as
                    | StatutContact
                    | undefined,
                  organisationPrincipale: filters.organisationPrincipale
                    ? Number(filters.organisationPrincipale)
                    : undefined,
                  actif:
                    filters.actif === 'all' ? 'all' : filters.actif === 'true',
                  pageSize: 2000,
                });
                exportCsv('contacts', all.items, CONTACT_CSV_COLS);
              } catch {
                toast.error('Export impossible');
              }
            }}
          >
            Exporter CSV
          </Button>
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Nouveau contact
          </Button>
        </div>
      </div>

      <ContactFilters
        value={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
      />

      <DataTable<Contact>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(c) => c.idContact}
        onRowClick={(c) => navigate(`/contacts/${c.idContact}`)}
        emptyState={
          <EmptyState
            icon={<Users className="h-8 w-8" />}
            title="Aucun contact"
            description="Aucun contact ne correspond aux filtres actuels."
            action={
              <Button
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setCreateOpen(true)}
              >
                Créer le premier contact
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
        title="Nouveau contact"
        description="Renseigne au moins un prénom, nom ou email. Les doublons sont vérifiés à la création."
        size="lg"
      >
        <ContactForm
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={(input) => handleSubmit(input, false)}
          submitLabel="Créer le contact"
        />
      </Modal>

      <ContactDedupDialog
        open={dedupMatches !== null}
        matches={dedupMatches ?? []}
        loading={createMutation.isPending}
        onMerge={(c) => {
          setDedupMatches(null);
          setMergeTarget(c);
        }}
        onClose={() => {
          setDedupMatches(null);
          setPendingInput(null);
        }}
        onForce={() => {
          if (pendingInput) handleSubmit(pendingInput, true);
        }}
      />

      <MergeContactDialog
        open={mergeTarget !== null}
        existing={mergeTarget}
        incoming={pendingInput}
        onClose={() => {
          setMergeTarget(null);
          setPendingInput(null);
          setCreateOpen(false);
        }}
        onMerged={(id) => {
          setMergeTarget(null);
          setPendingInput(null);
          setCreateOpen(false);
          navigate(`/contacts/${id}`);
        }}
      />
    </div>
  );
}
