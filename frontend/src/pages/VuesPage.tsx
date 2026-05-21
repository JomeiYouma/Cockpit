import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, Download, MessageSquare, UserMinus, UserPlus, Users, Building2 } from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { type CsvColumn } from '@/lib/csvExport';
import { useEntityCsvExport } from '@/hooks/useEntityCsvExport';
import { cn } from '@/lib/cn';
import {
  useActionsCetteSemaine,
  useActionsEnRetard,
  useContactsAQualifier,
  useContactsSansSuivi,
  useInteractionsRecentes,
} from '@/hooks/useVues';
import { vuesApi } from '@/api/vues';
import { useQuery } from '@tanstack/react-query';
import { ContactStatutBadge } from '@/components/contacts/ContactStatutBadge';
import { ActionStatutBadge } from '@/components/actions/ActionStatutBadge';
import { OrganisationTypeBadge } from '@/components/organisations/OrganisationTypeBadge';
import { TypeInteractionBadge } from '@/components/interactions/TypeInteractionBadge';
import { formatDate, formatDateTime } from '@/lib/format';
import type { Action, Contact, Interaction, Organisation, StatutContact, TypeOrganisation } from '@/types/api';
import type { TypeInteraction } from '@/api/interactions';

type Vue =
  | 'a-qualifier'
  | 'sans-suivi'
  | 'cette-semaine'
  | 'en-retard'
  | 'interactions-recentes'
  | 'par-metier';

const VUE_TITLES: Record<Vue, { label: string; icon: typeof Users; description: string }> = {
  'a-qualifier': {
    label: 'Contacts à qualifier',
    icon: UserPlus,
    description: 'Statut "nouveau" ou "à qualifier"',
  },
  'sans-suivi': {
    label: 'Contacts sans suivi',
    icon: UserMinus,
    description: 'Pas de contact depuis X mois',
  },
  'cette-semaine': {
    label: 'Actions cette semaine',
    icon: CalendarDays,
    description: 'Échéance dans la semaine en cours',
  },
  'en-retard': {
    label: 'Actions en retard',
    icon: AlertTriangle,
    description: 'Échéance passée, statut ouvert',
  },
  'interactions-recentes': {
    label: 'Interactions récentes',
    icon: MessageSquare,
    description: 'Sur les derniers jours',
  },
  'par-metier': {
    label: 'Par métier',
    icon: Users,
    description: 'Filtre par statut contact ou type d\'organisation',
  },
};

export function VuesPage() {
  const [vue, setVue] = useState<Vue>('a-qualifier');

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Vues métier</h1>
        <p className="text-sm text-ink-500">
          Raccourcis prédéfinis vers les questions qu'on se pose le plus souvent.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
        {(Object.keys(VUE_TITLES) as Vue[]).map((v) => {
          const { label, icon: Icon } = VUE_TITLES[v];
          const active = vue === v;
          return (
            <button
              key={v}
              onClick={() => setVue(v)}
              className={cn(
                'card-base flex flex-col items-start gap-1 p-3 text-left transition-colors',
                active
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'hover:bg-ink-50 text-ink-700',
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-sm font-medium">{label}</span>
            </button>
          );
        })}
      </div>

      <div>
        {vue === 'a-qualifier' && <ContactsAQualifierVue />}
        {vue === 'sans-suivi' && <ContactsSansSuiviVue />}
        {vue === 'cette-semaine' && <ActionsCetteSemaineVue />}
        {vue === 'en-retard' && <ActionsEnRetardVue />}
        {vue === 'interactions-recentes' && <InteractionsRecentesVue />}
        {vue === 'par-metier' && <ParMetierVue />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------

function VueCard({
  title,
  total,
  children,
  exportData,
}: {
  title: string;
  total?: number;
  children: React.ReactNode;
  exportData?: { filename: string; disabled?: boolean; onExport: () => void };
}) {
  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <CardTitle>{title}</CardTitle>
        <div className="flex items-center gap-2">
          {total !== undefined ? <Badge tone="neutral">{total}</Badge> : null}
          {exportData ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={exportData.onExport}
              disabled={exportData.disabled}
            >
              CSV
            </Button>
          ) : null}
        </div>
      </div>
      {children}
    </Card>
  );
}


function ContactsAQualifierVue() {
  const query = useContactsAQualifier({ pageSize: 50 });
  const exportContacts = useEntityCsvExport<Contact>('contacts', CONTACT_CSV_COLS);
  const columns: Column<Contact>[] = [
    {
      key: 'nom',
      header: 'Nom',
      cell: (c) => (
        <Link to={`/contacts/${c.idContact}`} className="font-medium text-ink-900 hover:text-brand-700">
          {c.nomComplet || '(sans nom)'}
        </Link>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      cell: (c) => c.emailPrincipal ?? <span className="text-ink-400">—</span>,
    },
    {
      key: 'statut',
      header: 'Statut',
      cell: (c) => <ContactStatutBadge statut={c.statutContact} />,
    },
    {
      key: 'date',
      header: 'Créé le',
      cell: (c) => formatDate(c.dateCreation),
    },
  ];
  return (
    <VueCard
      title="Contacts à qualifier"
      total={query.data?.total}
      exportData={{
        filename: 'contacts-a-qualifier',
        disabled: !query.data?.items?.length,
        onExport: () => exportContacts('contacts-a-qualifier', query.data?.items),
      }}
    >
      <DataTable<Contact>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(c) => c.idContact}
        emptyState={
          <EmptyState
            title="Plus aucun contact à qualifier"
            description="Tout le monde a un statut clair, beau travail !"
          />
        }
      />
    </VueCard>
  );
}

const CONTACT_CSV_COLS: CsvColumn<Contact>[] = [
  { header: 'Nom complet', value: (c) => c.nomComplet },
  { header: 'Email', value: (c) => c.emailPrincipal },
  { header: 'Téléphone', value: (c) => c.telephone },
  { header: 'Fonction', value: (c) => c.fonction },
  { header: 'Statut', value: (c) => c.statutContact },
  { header: 'Dernier contact', value: (c) => c.dernierContactDate },
  { header: 'Créé le', value: (c) => c.dateCreation },
];

const ACTION_CSV_COLS: CsvColumn<Action>[] = [
  { header: 'Titre', value: (a) => a.titreAction },
  { header: 'Type', value: (a) => a.typeAction },
  { header: 'Statut', value: (a) => a.statutAction },
  { header: 'Priorité', value: (a) => a.priorite },
  { header: 'Échéance', value: (a) => a.dateEcheance },
  { header: 'Responsable', value: (a) => a.responsable },
];

const INTERACTION_CSV_COLS: CsvColumn<Interaction>[] = [
  { header: 'Date', value: (i) => i.dateInteraction },
  { header: 'Type', value: (i) => i.typeInteraction },
  { header: 'Canal', value: (i) => i.canal },
  { header: 'Titre', value: (i) => i.titreInteraction },
  { header: 'Résumé', value: (i) => i.resume },
];

const ORGANISATION_CSV_COLS: CsvColumn<Organisation>[] = [
  { header: 'Nom', value: (o) => o.nomOrganisation },
  { header: 'Type', value: (o) => o.typeOrganisation },
  { header: 'Ville', value: (o) => o.ville },
  { header: 'Pays', value: (o) => o.pays },
  { header: 'Site web', value: (o) => o.siteWeb },
];

function ContactsSansSuiviVue() {
  const [mois, setMois] = useState(6);
  const query = useContactsSansSuivi({ pageSize: 50, moisInactivite: mois });
  const exportContacts = useEntityCsvExport<Contact>('contacts', CONTACT_CSV_COLS);
  const columns: Column<Contact>[] = [
    {
      key: 'nom',
      header: 'Nom',
      cell: (c) => (
        <Link to={`/contacts/${c.idContact}`} className="font-medium text-ink-900 hover:text-brand-700">
          {c.nomComplet || '(sans nom)'}
        </Link>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      cell: (c) => c.emailPrincipal ?? <span className="text-ink-400">—</span>,
    },
    {
      key: 'dernier',
      header: 'Dernier contact',
      cell: (c) =>
        c.dernierContactDate ? formatDate(c.dernierContactDate) : <Badge tone="warning">Jamais</Badge>,
    },
  ];
  return (
    <VueCard
      title={`Contacts sans suivi depuis ${mois} mois`}
      total={query.data?.total}
      exportData={{
        filename: `contacts-sans-suivi-${mois}m`,
        disabled: !query.data?.items?.length,
        onExport: () => exportContacts(`contacts-sans-suivi-${mois}m`, query.data?.items),
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm text-ink-600">Seuil :</span>
        <div className="w-32">
          <Select value={mois} onChange={(e) => setMois(Number(e.target.value))}>
            {[3, 6, 9, 12, 18, 24].map((m) => (
              <option key={m} value={m}>
                {m} mois
              </option>
            ))}
          </Select>
        </div>
      </div>
      <DataTable<Contact>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(c) => c.idContact}
        emptyState={
          <EmptyState title="Aucun contact en sommeil" description="Bon suivi de la base !" />
        }
      />
    </VueCard>
  );
}

function ActionsCetteSemaineVue() {
  const query = useActionsCetteSemaine({ pageSize: 50 });
  return <ActionsTable title="Actions de la semaine" filename="actions-semaine" query={query} />;
}

function ActionsEnRetardVue() {
  const query = useActionsEnRetard({ pageSize: 50 });
  return <ActionsTable title="Actions en retard" filename="actions-en-retard" query={query} />;
}

function ActionsTable({
  title,
  filename,
  query,
}: {
  title: string;
  filename: string;
  query: ReturnType<typeof useActionsCetteSemaine>;
}) {
  const exportActions = useEntityCsvExport<Action>('actions', ACTION_CSV_COLS);
  const columns: Column<Action>[] = [
    {
      key: 'statut',
      header: 'Statut',
      cell: (a) => <ActionStatutBadge statut={a.statutAction} />,
    },
    {
      key: 'titre',
      header: 'Action',
      cell: (a) => (
        <Link to={`/actions`} className="font-medium text-ink-900 hover:text-brand-700">
          {a.titreAction}
        </Link>
      ),
    },
    {
      key: 'echeance',
      header: 'Échéance',
      cell: (a) => formatDate(a.dateEcheance),
    },
  ];
  return (
    <VueCard
      title={title}
      total={query.data?.total}
      exportData={{
        filename,
        disabled: !query.data?.items?.length,
        onExport: () => exportActions(filename, query.data?.items),
      }}
    >
      <DataTable<Action>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(a) => a.idAction}
        emptyState={<EmptyState title="Rien à signaler" />}
      />
    </VueCard>
  );
}

function InteractionsRecentesVue() {
  const [jours, setJours] = useState(30);
  const query = useInteractionsRecentes({ pageSize: 50, jours });
  const exportInter = useEntityCsvExport<Interaction>('interactions', INTERACTION_CSV_COLS);
  const columns: Column<Interaction>[] = [
    {
      key: 'date',
      header: 'Date',
      cell: (i) => formatDateTime(i.dateInteraction),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (i) => <TypeInteractionBadge type={i.typeInteraction as TypeInteraction} />,
    },
    {
      key: 'titre',
      header: 'Titre',
      cell: (i) => i.titreInteraction,
    },
  ];
  return (
    <VueCard
      title={`Interactions des ${jours} derniers jours`}
      total={query.data?.total}
      exportData={{
        filename: `interactions-${jours}j`,
        disabled: !query.data?.items?.length,
        onExport: () => exportInter(`interactions-${jours}j`, query.data?.items),
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm text-ink-600">Période :</span>
        <div className="w-32">
          <Select value={jours} onChange={(e) => setJours(Number(e.target.value))}>
            {[7, 14, 30, 60, 90].map((j) => (
              <option key={j} value={j}>
                {j} jours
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
        emptyState={<EmptyState title="Aucune interaction dans la période" />}
      />
    </VueCard>
  );
}

const METIERS = [
  { value: 'presse', label: 'Presse', kind: 'contacts' as const },
  { value: 'financeurs', label: 'Financeurs', kind: 'contacts' as const },
  { value: 'chercheurs', label: 'Chercheurs', kind: 'contacts' as const },
  { value: 'intervenants', label: 'Intervenants', kind: 'contacts' as const },
  { value: 'collectivites', label: 'Collectivités', kind: 'organisations' as const },
  { value: 'universites', label: 'Universités/Écoles', kind: 'organisations' as const },
  { value: 'festivals', label: 'Festivals/Lieux culturels', kind: 'organisations' as const },
  { value: 'medias', label: 'Médias', kind: 'organisations' as const },
  { value: 'laboratoires', label: 'Laboratoires', kind: 'organisations' as const },
  { value: 'entreprises', label: 'Entreprises', kind: 'organisations' as const },
  { value: 'fondations', label: 'Fondations', kind: 'organisations' as const },
];

function ParMetierVue() {
  const [metier, setMetier] = useState(METIERS[0]!.value);
  const meta = METIERS.find((m) => m.value === metier);
  const exportContacts = useEntityCsvExport<Contact>('contacts', CONTACT_CSV_COLS);
  const exportOrgas = useEntityCsvExport<Organisation>('organisations', ORGANISATION_CSV_COLS);

  const query = useQuery({
    queryKey: ['vues', 'par-metier', metier, { pageSize: 100 }],
    queryFn: () => vuesApi.parMetier(metier, { pageSize: 100 }),
  });

  const items = (query.data?.items ?? []) as Contact[] | Organisation[];
  return (
    <VueCard
      title="Par métier"
      total={query.data?.total}
      exportData={{
        filename: `par-metier-${metier}`,
        disabled: items.length === 0,
        onExport: () =>
          meta?.kind === 'contacts'
            ? exportContacts(`par-metier-${metier}`, items as Contact[])
            : exportOrgas(`par-metier-${metier}`, items as Organisation[]),
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm text-ink-600">Métier :</span>
        <div className="w-64">
          <Select value={metier} onChange={(e) => setMetier(e.target.value)}>
            {METIERS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label} ({m.kind === 'contacts' ? 'contacts' : 'orgas'})
              </option>
            ))}
          </Select>
        </div>
      </div>

      {meta?.kind === 'contacts' ? (
        <DataTable<Contact>
          columns={[
            {
              key: 'nom',
              header: 'Nom',
              cell: (c) => (
                <Link
                  to={`/contacts/${c.idContact}`}
                  className="font-medium text-ink-900 hover:text-brand-700"
                >
                  {c.nomComplet || '(sans nom)'}
                </Link>
              ),
            },
            {
              key: 'email',
              header: 'Email',
              cell: (c) => c.emailPrincipal ?? <span className="text-ink-400">—</span>,
            },
            {
              key: 'statut',
              header: 'Statut',
              cell: (c) => <ContactStatutBadge statut={c.statutContact as StatutContact} />,
            },
          ]}
          rows={(query.data?.items as Contact[] | undefined) ?? []}
          loading={query.isLoading}
          rowKey={(c) => c.idContact}
          emptyState={<EmptyState icon={<Users className="h-8 w-8" />} title="Aucun résultat" />}
        />
      ) : (
        <DataTable<Organisation>
          columns={[
            {
              key: 'nom',
              header: 'Nom',
              cell: (o) => (
                <Link
                  to={`/organisations/${o.idOrganisation}`}
                  className="font-medium text-ink-900 hover:text-brand-700"
                >
                  {o.nomOrganisation}
                </Link>
              ),
            },
            {
              key: 'type',
              header: 'Type',
              cell: (o) => <OrganisationTypeBadge type={o.typeOrganisation as TypeOrganisation} />,
            },
            {
              key: 'ville',
              header: 'Ville',
              cell: (o) => o.ville ?? <span className="text-ink-400">—</span>,
            },
          ]}
          rows={(query.data?.items as Organisation[] | undefined) ?? []}
          loading={query.isLoading}
          rowKey={(o) => o.idOrganisation}
          emptyState={
            <EmptyState icon={<Building2 className="h-8 w-8" />} title="Aucun résultat" />
          }
        />
      )}
    </VueCard>
  );
}
