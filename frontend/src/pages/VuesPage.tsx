import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarDays,
  Download,
  MessageSquare,
  UserMinus,
  UserPlus,
  Users,
  Tag,
} from 'lucide-react';
import { Card, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataTable, type Column } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Select } from '@/components/ui/Select';
import { exportCsv, type CsvColumn } from '@/lib/csvExport';
import { cn } from '@/lib/cn';
import {
  useContactsAQualifier,
  useContactsParCategorie,
  useContactsSansSuivi,
  useInteractionsRecentes,
  useTachesCetteSemaine,
  useTachesEnRetard,
} from '@/hooks/useVues';
import {
  ContactCategorieBadge,
  ContactStatutBadge,
  CATEGORIE_LABEL,
  CATEGORIE_VALUES,
} from '@/components/contacts/ContactStatutBadge';
import { TacheStatutBadge } from '@/components/taches/TacheStatutBadge';
import { TypeInteractionBadge } from '@/components/interactions/TypeInteractionBadge';
import { formatDate, formatDateTime } from '@/lib/format';
import type { CategorieContact, Contact, Interaction, Tache } from '@/types/api';

type Vue =
  | 'a-qualifier'
  | 'sans-suivi'
  | 'taches-semaine'
  | 'taches-retard'
  | 'interactions-recentes'
  | 'par-categorie';

const VUE_TITLES: Record<Vue, { label: string; icon: typeof Users; description: string }> = {
  'a-qualifier': {
    label: 'Contacts à qualifier',
    icon: UserPlus,
    description: 'Statut "à qualifier"',
  },
  'sans-suivi': {
    label: 'Contacts sans suivi',
    icon: UserMinus,
    description: 'Pas de contact depuis X mois',
  },
  'taches-semaine': {
    label: 'Tâches cette semaine',
    icon: CalendarDays,
    description: 'Échéance dans la semaine en cours',
  },
  'taches-retard': {
    label: 'Tâches en retard',
    icon: AlertTriangle,
    description: 'Échéance passée, statut ouvert',
  },
  'interactions-recentes': {
    label: 'Interactions récentes',
    icon: MessageSquare,
    description: 'Sur les derniers jours',
  },
  'par-categorie': {
    label: 'Par catégorie',
    icon: Tag,
    description: 'Filtre par catégorie de contact',
  },
};

export function VuesPage() {
  const [vue, setVue] = useState<Vue>('a-qualifier');

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Vues</h1>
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
        {vue === 'taches-semaine' && <TachesCetteSemaineVue />}
        {vue === 'taches-retard' && <TachesEnRetardVue />}
        {vue === 'interactions-recentes' && <InteractionsRecentesVue />}
        {vue === 'par-categorie' && <ParCategorieVue />}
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

const CONTACT_CSV_COLS: CsvColumn<Contact>[] = [
  { header: 'Nom complet', value: (c) => c.nomComplet },
  { header: 'Catégorie', value: (c) => c.categorie },
  { header: 'Email', value: (c) => c.emailPrincipal },
  { header: 'Téléphone', value: (c) => c.telephone },
  { header: 'Fonction', value: (c) => c.fonction },
  { header: 'Statut', value: (c) => c.statutContact },
  { header: 'Dernier contact', value: (c) => c.dernierContactDate },
  { header: 'Créé le', value: (c) => c.dateCreation },
];

const TACHE_CSV_COLS: CsvColumn<Tache>[] = [
  { header: 'Titre', value: (t) => t.titreTache },
  { header: 'Type', value: (t) => t.typeTache },
  { header: 'Statut', value: (t) => t.statutTache },
  { header: 'Priorité', value: (t) => t.priorite },
  { header: 'Échéance', value: (t) => t.dateEcheance },
  { header: 'Responsable', value: (t) => t.responsable },
];

const INTERACTION_CSV_COLS: CsvColumn<Interaction>[] = [
  { header: 'Date', value: (i) => i.dateInteraction },
  { header: 'Type', value: (i) => i.typeInteraction },
  { header: 'Canal', value: (i) => i.canal },
  { header: 'Titre', value: (i) => i.titreInteraction },
  { header: 'Résumé', value: (i) => i.resume },
];

function ContactsAQualifierVue() {
  const query = useContactsAQualifier({ pageSize: 50 });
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
      key: 'categorie',
      header: 'Catégorie',
      cell: (c) => <ContactCategorieBadge categorie={c.categorie} />,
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
        onExport: () =>
          query.data?.items &&
          exportCsv('contacts-a-qualifier', query.data.items, CONTACT_CSV_COLS),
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

function ContactsSansSuiviVue() {
  const [mois, setMois] = useState(6);
  const query = useContactsSansSuivi({ pageSize: 50, moisInactivite: mois });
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
      key: 'categorie',
      header: 'Catégorie',
      cell: (c) => <ContactCategorieBadge categorie={c.categorie} />,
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
        onExport: () =>
          query.data?.items &&
          exportCsv(`contacts-sans-suivi-${mois}m`, query.data.items, CONTACT_CSV_COLS),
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

function TachesCetteSemaineVue() {
  const query = useTachesCetteSemaine({ pageSize: 50 });
  return <TachesTable title="Tâches de la semaine" filename="taches-semaine" query={query} />;
}

function TachesEnRetardVue() {
  const query = useTachesEnRetard({ pageSize: 50 });
  return <TachesTable title="Tâches en retard" filename="taches-en-retard" query={query} />;
}

function TachesTable({
  title,
  filename,
  query,
}: {
  title: string;
  filename: string;
  query: ReturnType<typeof useTachesCetteSemaine>;
}) {
  const columns: Column<Tache>[] = [
    {
      key: 'statut',
      header: 'Statut',
      cell: (t) => <TacheStatutBadge statut={t.statutTache} />,
    },
    {
      key: 'titre',
      header: 'Tâche',
      cell: (t) => (
        <Link to={`/taches`} className="font-medium text-ink-900 hover:text-brand-700">
          {t.titreTache}
        </Link>
      ),
    },
    {
      key: 'echeance',
      header: 'Échéance',
      cell: (t) => formatDate(t.dateEcheance),
    },
  ];
  return (
    <VueCard
      title={title}
      total={query.data?.total}
      exportData={{
        filename,
        disabled: !query.data?.items?.length,
        onExport: () =>
          query.data?.items && exportCsv(filename, query.data.items, TACHE_CSV_COLS),
      }}
    >
      <DataTable<Tache>
        columns={columns}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(t) => t.idTache}
        emptyState={<EmptyState title="Rien à signaler" />}
      />
    </VueCard>
  );
}

function InteractionsRecentesVue() {
  const [jours, setJours] = useState(30);
  const query = useInteractionsRecentes({ pageSize: 50, jours });
  const columns: Column<Interaction>[] = [
    {
      key: 'date',
      header: 'Date',
      cell: (i) => formatDateTime(i.dateInteraction),
    },
    {
      key: 'type',
      header: 'Type',
      cell: (i) => <TypeInteractionBadge type={i.typeInteraction} />,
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
        onExport: () =>
          query.data?.items &&
          exportCsv(`interactions-${jours}j`, query.data.items, INTERACTION_CSV_COLS),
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

function ParCategorieVue() {
  const [categorie, setCategorie] = useState<CategorieContact>('pro');
  const query = useContactsParCategorie(categorie, { pageSize: 100 });

  return (
    <VueCard
      title={`Catégorie : ${CATEGORIE_LABEL[categorie]}`}
      total={query.data?.total}
      exportData={{
        filename: `categorie-${categorie}`,
        disabled: !query.data?.items?.length,
        onExport: () =>
          query.data?.items &&
          exportCsv(`categorie-${categorie}`, query.data.items, CONTACT_CSV_COLS),
      }}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm text-ink-600">Catégorie :</span>
        <div className="w-48">
          <Select
            value={categorie}
            onChange={(e) => setCategorie(e.target.value as CategorieContact)}
          >
            {CATEGORIE_VALUES.map((c) => (
              <option key={c} value={c}>
                {CATEGORIE_LABEL[c]}
              </option>
            ))}
          </Select>
        </div>
      </div>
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
            cell: (c) => <ContactStatutBadge statut={c.statutContact} />,
          },
        ]}
        rows={query.data?.items}
        loading={query.isLoading}
        rowKey={(c) => c.idContact}
        emptyState={<EmptyState icon={<Users className="h-8 w-8" />} title="Aucun résultat" />}
      />
    </VueCard>
  );
}
