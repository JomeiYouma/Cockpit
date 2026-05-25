import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarDays,
  CalendarPlus,
  CheckSquare,
  ChevronRight,
  Inbox,
  Mail,
  Star,
  UserPlus,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { SyncIndicator } from '@/components/ui/SyncIndicator';
import { TacheStatutBadge } from '@/components/taches/TacheStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import { DashboardCalendar } from '@/components/dashboard/DashboardCalendar';
import { useMe } from '@/hooks/useAuth';
import { useTachesList } from '@/hooks/useTaches';
import { gmailInboxApi } from '@/api/gmail';
import { calendarApi } from '@/api/calendar';
import { evenementsApi } from '@/api/evenements';
import { ApiError } from '@/api/client';
import { formatDate, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const TODAY = new Date().toISOString().slice(0, 10);
const longDateFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

export function DashboardPage() {
  const { data: me } = useMe();
  const prenom = me?.user?.nomComplet?.split(' ')[0];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* --- Header : salutation + raccourcis + KPIs --- */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">
            Bonjour {prenom ?? '👋'}
          </h1>
          <p className="text-sm capitalize text-ink-500">
            {longDateFmt.format(new Date())}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <QuickAction to="/taches" icon={<CheckSquare className="h-4 w-4" />} label="Nouvelle tâche" />
          <QuickAction to="/calendrier" icon={<CalendarPlus className="h-4 w-4" />} label="Nouvel événement" />
          <QuickAction to="/contacts" icon={<UserPlus className="h-4 w-4" />} label="Nouveau contact" />
          <QuickAction to="/composer" icon={<Mail className="h-4 w-4" />} label="Écrire un mail" />
        </div>
      </div>

      <TodaySummary />

      {/* --- Messages + Tâches --- */}
      <div className="grid gap-4 lg:grid-cols-2">
        <MessagesWidget />
        <TachesWidget />
      </div>

      {/* --- Calendrier mensuel pleine largeur --- */}
      <DashboardCalendar />
    </div>
  );
}

// ----------------------------------------------------------------------------

function QuickAction({
  to,
  icon,
  label,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-ink-300 bg-surface px-3 text-sm font-medium text-ink-700 transition-colors hover:bg-ink-100"
    >
      {icon}
      {label}
    </Link>
  );
}

// ----------------------------------------------------------------------------

function TodaySummary() {
  const messagesQuery = useQuery({
    queryKey: ['dashboard', 'today', 'messages'],
    queryFn: () => gmailInboxApi.listThreads({ unreadOnly: true, pageSize: 1 }),
  });
  const eventsQuery = useQuery({
    queryKey: ['dashboard', 'today', 'google'],
    queryFn: () => calendarApi.upcoming(30),
    retry: false,
  });
  const cockpitQuery = useQuery({
    queryKey: ['dashboard', 'today', 'cockpit'],
    queryFn: () =>
      evenementsApi.list({
        dateDebutDu: TODAY,
        dateDebutAu: TODAY,
        ordre: 'date_asc',
        pageSize: 50,
      }),
  });
  const tachesQuery = useTachesList({ pageSize: 200 });

  const counts = useMemo(() => {
    const googleToday = (eventsQuery.data?.events ?? []).filter(
      (e) => e.start && e.start.slice(0, 10) === TODAY,
    ).length;
    const cockpitToday = cockpitQuery.data?.items.length ?? 0;
    const taches = (tachesQuery.data?.items ?? []).filter(
      (t) => t.statutTache === 'a_faire' || t.statutTache === 'en_cours',
    );
    const tachesDuesAujourdhui = taches.filter(
      (t) => t.dateEcheance === TODAY,
    ).length;
    const tachesEnRetard = taches.filter(
      (t) => t.dateEcheance && t.dateEcheance < TODAY,
    ).length;
    const messagesNonLus = messagesQuery.data?.total ?? 0;
    return {
      rdv: googleToday + cockpitToday,
      tachesAujourdhui: tachesDuesAujourdhui,
      tachesEnRetard,
      messagesNonLus,
    };
  }, [eventsQuery.data, cockpitQuery.data, tachesQuery.data, messagesQuery.data]);

  // Bloquer uniquement sur Cockpit (tâches + événements internes). Google
  // Calendar et Gmail sont lents — leurs KPIs apparaissent en delta dès que
  // les queries résolvent, sans cacher l'UI.
  const loading = cockpitQuery.isLoading || tachesQuery.isLoading;
  const googleSyncing = eventsQuery.isFetching && !eventsQuery.isError;
  const messagesSyncing = messagesQuery.isFetching && !messagesQuery.isError;

  if (loading) {
    return <Skeleton className="h-16 w-full" />;
  }

  const allZero =
    counts.rdv === 0 &&
    counts.tachesAujourdhui === 0 &&
    counts.tachesEnRetard === 0 &&
    counts.messagesNonLus === 0;

  if (allZero && !googleSyncing && !messagesSyncing) {
    return (
      <Card className="bg-gradient-to-r from-brand-50 to-surface">
        <div className="text-sm text-ink-700">
          Rien d'urgent aujourd'hui — bonne journée ✨
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard
          icon={<CalendarDays className="h-4 w-4" />}
          value={counts.rdv}
          label={counts.rdv > 1 ? 'RDV aujourd’hui' : 'RDV aujourd’hui'}
          tone="brand"
          to="/calendrier"
          syncing={googleSyncing}
        />
        <KpiCard
          icon={<CheckSquare className="h-4 w-4" />}
          value={counts.tachesAujourdhui}
          label={counts.tachesAujourdhui > 1 ? 'tâches dues' : 'tâche due'}
          tone="amber"
          to="/taches"
        />
        <KpiCard
          icon={<AlertTriangle className="h-4 w-4" />}
          value={counts.tachesEnRetard}
          label={counts.tachesEnRetard > 1 ? 'en retard' : 'en retard'}
          tone={counts.tachesEnRetard > 0 ? 'red' : 'neutral'}
          to="/taches"
        />
        <KpiCard
          icon={<Inbox className="h-4 w-4" />}
          value={counts.messagesNonLus}
          label="non lus"
          tone={counts.messagesNonLus > 0 ? 'brand' : 'neutral'}
          to="/inbox"
          syncing={messagesSyncing}
        />
      </div>
    </div>
  );
}

interface KpiCardProps {
  icon: React.ReactNode;
  value: number;
  label: string;
  tone: 'brand' | 'amber' | 'red' | 'neutral';
  to: string;
  /**
   * Si vrai, affiche un petit spinner à côté du nombre — la valeur affichée
   * peut encore évoluer (typiquement quand on attend une source lente comme
   * Google Calendar ou Gmail).
   */
  syncing?: boolean;
}

function KpiCard({ icon, value, label, tone, to, syncing }: KpiCardProps) {
  const toneClasses = {
    brand: 'text-brand-700 bg-brand-50',
    amber: 'text-amber-700 bg-amber-50',
    red: 'text-red-700 bg-red-50',
    neutral: 'text-ink-500 bg-ink-50',
  }[tone];

  return (
    <Link
      to={to}
      className="card-base flex items-center gap-3 p-3 transition-colors hover:bg-ink-50"
    >
      <span
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-md',
          toneClasses,
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1.5">
          <div className="text-xl font-semibold leading-none text-ink-900">{value}</div>
          {syncing ? <SyncIndicator label="…" /> : null}
        </div>
        <div className="mt-1 truncate text-xs text-ink-500">{label}</div>
      </div>
    </Link>
  );
}

// ----------------------------------------------------------------------------

interface WidgetShellProps {
  title: string;
  icon: React.ReactNode;
  count?: number;
  countTone?: 'neutral' | 'brand' | 'danger' | 'warning';
  to: string;
  toLabel: string;
  children: React.ReactNode;
}

function WidgetShell({
  title,
  icon,
  count,
  countTone = 'neutral',
  to,
  toLabel,
  children,
}: WidgetShellProps) {
  return (
    <Card className="flex h-[26rem] flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-ink-200 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-brand-600">{icon}</span>
          <h2 className="text-sm font-semibold text-ink-900">{title}</h2>
          {count !== undefined ? <Badge tone={countTone}>{count}</Badge> : null}
        </div>
        <Link
          to={to}
          className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-700 hover:underline"
        >
          {toLabel}
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="-mr-2 mt-2 flex-1 overflow-y-auto pr-2">{children}</div>
    </Card>
  );
}

function WidgetEmpty({ text }: { text: string }) {
  return (
    <div className="flex h-full items-center justify-center px-4 text-center text-sm text-ink-500">
      {text}
    </div>
  );
}

function WidgetError({ error }: { error: unknown }) {
  const msg = error instanceof ApiError ? error.message : 'Erreur de chargement';
  return (
    <div className="flex h-full items-center justify-center px-4 text-center text-sm text-red-600">
      {msg}
    </div>
  );
}

function WidgetLoading() {
  return (
    <div className="space-y-2 py-1">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  );
}

// ----------------------------------------------------------------------------

function MessagesWidget() {
  const query = useQuery({
    queryKey: ['dashboard', 'messages'],
    queryFn: () => gmailInboxApi.listThreads({ unreadOnly: true, pageSize: 12 }),
  });

  const items = query.data?.items ?? [];

  return (
    <WidgetShell
      title="Messages"
      icon={<Inbox className="h-4 w-4" />}
      count={query.data?.total}
      countTone={(query.data?.total ?? 0) > 0 ? 'brand' : 'neutral'}
      to="/inbox"
      toLabel="Inbox"
    >
      {query.isLoading ? (
        <WidgetLoading />
      ) : query.isError ? (
        <WidgetError error={query.error} />
      ) : items.length === 0 ? (
        <WidgetEmpty text="Aucun message non lu — boîte au clair ✨" />
      ) : (
        <ul className="divide-y divide-ink-100">
          {items.map((t) => (
            <li key={t.idThread}>
              <Link
                to="/inbox"
                className="block px-1 py-2.5 transition-colors hover:bg-ink-50"
              >
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                  {t.important ? (
                    <Star className="h-3.5 w-3.5 shrink-0 text-amber-500" fill="currentColor" />
                  ) : null}
                  <span className="truncate text-sm font-medium text-ink-900">
                    {t.subject || '(sans sujet)'}
                  </span>
                </div>
                <div className="mt-0.5 truncate pl-4 text-xs text-ink-500">
                  {t.snippet ?? '—'}
                </div>
                <div className="mt-0.5 pl-4 text-xs text-ink-400">
                  {t.dateDernier ? formatDateTime(t.dateDernier) : ''}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 px-1 text-[11px] text-ink-400">
        Gmail pour l'instant — WhatsApp / Discord à venir.
      </p>
    </WidgetShell>
  );
}

// ----------------------------------------------------------------------------

function TachesWidget() {
  const query = useTachesList({ pageSize: 50 });

  const ouvertes = (query.data?.items ?? [])
    .filter((t) => t.statutTache === 'a_faire' || t.statutTache === 'en_cours')
    .slice(0, 12);

  return (
    <WidgetShell
      title="Tâches"
      icon={<CheckSquare className="h-4 w-4" />}
      count={ouvertes.length}
      to="/taches"
      toLabel="Toutes les tâches"
    >
      {query.isLoading ? (
        <WidgetLoading />
      ) : query.isError ? (
        <WidgetError error={query.error} />
      ) : ouvertes.length === 0 ? (
        <WidgetEmpty text="Aucune tâche en cours — bravo 🎉" />
      ) : (
        <ul className="divide-y divide-ink-100">
          {ouvertes.map((t) => {
            const enRetard =
              t.dateEcheance !== null && t.dateEcheance < TODAY;
            return (
              <li key={t.idTache}>
                <Link
                  to="/taches"
                  className="block px-1 py-2.5 transition-colors hover:bg-ink-50"
                >
                  <div className="flex items-center gap-2">
                    <TacheStatutBadge statut={t.statutTache} />
                    <PrioriteBadge priorite={t.priorite} />
                    <span className="truncate text-sm font-medium text-ink-900">
                      {t.titreTache}
                    </span>
                  </div>
                  <div
                    className={cn(
                      'mt-0.5 flex items-center gap-1 text-xs',
                      enRetard ? 'text-red-600' : 'text-ink-500',
                    )}
                  >
                    {enRetard ? <AlertTriangle className="h-3 w-3" /> : null}
                    {t.dateEcheance
                      ? `Échéance : ${formatDate(t.dateEcheance)}${enRetard ? ' (en retard)' : ''}`
                      : 'Sans échéance'}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </WidgetShell>
  );
}
