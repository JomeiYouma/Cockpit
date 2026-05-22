import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Inbox,
  MapPin,
  Star,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { TacheStatutBadge } from '@/components/taches/TacheStatutBadge';
import { PrioriteBadge } from '@/components/projets/PrioriteBadge';
import { useMe } from '@/hooks/useAuth';
import { useTachesList } from '@/hooks/useTaches';
import { gmailInboxApi } from '@/api/gmail';
import { calendarApi } from '@/api/calendar';
import { evenementsApi } from '@/api/evenements';
import { tachesApi } from '@/api/taches';
import { ApiError } from '@/api/client';
import { formatDate, formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';

const TODAY = new Date().toISOString().slice(0, 10);

const eventDateFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
const eventDayFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
});

export function DashboardPage() {
  const { data: me } = useMe();

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">
          Bonjour {me?.user?.nomComplet?.split(' ')[0] ?? '👋'}
        </h1>
        <p className="text-sm text-ink-500">
          Tes messages, ton agenda et tes tâches en un coup d'œil.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <MessagesWidget />
        <CalendrierWidget />
        <TachesWidget />
      </div>
    </div>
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

interface AgendaItem {
  key: string;
  sortTs: number;
  kind: 'google' | 'cockpit' | 'tache';
  label: string;
  dateLabel: string;
  location: string | null;
  overdue: boolean;
  href?: string;
  to?: string;
}

function CalendrierWidget() {
  const googleQuery = useQuery({
    queryKey: ['dashboard', 'calendrier', 'google'],
    queryFn: () => calendarApi.upcoming(15),
    retry: false,
  });
  const cockpitQuery = useQuery({
    queryKey: ['dashboard', 'calendrier', 'cockpit'],
    queryFn: () =>
      evenementsApi.list({ dateDebutDu: TODAY, ordre: 'date_asc', pageSize: 15 }),
  });
  const tachesQuery = useQuery({
    queryKey: ['dashboard', 'calendrier', 'taches'],
    queryFn: () => tachesApi.list({ echeanceDu: TODAY, pageSize: 30 }),
  });

  const loading =
    googleQuery.isLoading || cockpitQuery.isLoading || tachesQuery.isLoading;

  const googleErr = googleQuery.error instanceof ApiError ? googleQuery.error : null;
  const googleNeedsReconnect =
    !!googleErr &&
    (googleErr.status === 403 || /refresh|scope|token|compte/i.test(googleErr.message));

  const items: AgendaItem[] = [];
  for (const e of googleQuery.data?.events ?? []) {
    if (!e.start) continue;
    items.push({
      key: `g-${e.id}`,
      sortTs: new Date(e.start).getTime(),
      kind: 'google',
      label: e.summary || '(sans titre)',
      dateLabel: e.allDay
        ? eventDayFmt.format(new Date(e.start))
        : eventDateFmt.format(new Date(e.start)),
      location: e.location,
      overdue: false,
      href: e.htmlLink ?? undefined,
    });
  }
  for (const ev of cockpitQuery.data?.items ?? []) {
    if (!ev.dateDebut) continue;
    items.push({
      key: `c-${ev.idEvenement}`,
      sortTs: new Date(ev.dateDebut).getTime(),
      kind: 'cockpit',
      label: ev.nomEvenement,
      dateLabel: eventDayFmt.format(new Date(ev.dateDebut)),
      location: ev.lieu ?? ev.ville,
      overdue: false,
      to: `/evenements/${ev.idEvenement}`,
    });
  }
  for (const t of tachesQuery.data?.items ?? []) {
    if (!t.dateEcheance) continue;
    if (t.statutTache === 'fait' || t.statutTache === 'annule') continue;
    items.push({
      key: `t-${t.idTache}`,
      sortTs: new Date(t.dateEcheance).getTime(),
      kind: 'tache',
      label: t.titreTache,
      dateLabel: eventDayFmt.format(new Date(t.dateEcheance)),
      location: null,
      overdue: t.dateEcheance < TODAY,
      to: '/taches',
    });
  }
  items.sort((a, b) => a.sortTs - b.sortTs);
  const top = items.slice(0, 12);

  return (
    <WidgetShell
      title="Calendrier"
      icon={<CalendarDays className="h-4 w-4" />}
      count={loading ? undefined : top.length}
      to="/calendrier"
      toLabel="Agenda"
    >
      {loading ? (
        <WidgetLoading />
      ) : top.length === 0 ? (
        <WidgetEmpty text="Rien de prévu — agenda et tâches au clair." />
      ) : (
        <ul className="divide-y divide-ink-100">
          {top.map((it) => (
            <AgendaRow key={it.key} item={it} />
          ))}
        </ul>
      )}
      {googleNeedsReconnect ? (
        <p className="mt-2 px-1 text-[11px] text-amber-700">
          Google Calendar non connecté —{' '}
          <a
            href="/api/integrations/google/connect?sphere=perso"
            className="font-medium underline"
          >
            reconnecter
          </a>
        </p>
      ) : (
        <p className="mt-2 px-1 text-[11px] text-ink-400">
          Événements Google + Cockpit + échéances de tâches.
        </p>
      )}
    </WidgetShell>
  );
}

function AgendaRow({ item }: { item: AgendaItem }) {
  const Icon =
    item.kind === 'google'
      ? CalendarDays
      : item.kind === 'cockpit'
        ? Users
        : CheckSquare;
  const dateTone =
    item.kind === 'google'
      ? 'text-brand-700'
      : item.kind === 'cockpit'
        ? 'text-violet-700'
        : item.overdue
          ? 'text-red-600'
          : 'text-amber-700';

  const body = (
    <>
      <div className="truncate text-sm font-medium text-ink-900">{item.label}</div>
      <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-ink-500">
        <span className={cn('inline-flex items-center gap-1 font-medium', dateTone)}>
          <Icon className="h-3 w-3" />
          {item.dateLabel}
          {item.overdue ? ' (en retard)' : ''}
        </span>
        {item.location ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {item.location}
          </span>
        ) : null}
      </div>
    </>
  );

  const cls = 'block px-1 py-2.5 transition-colors hover:bg-ink-50';
  if (item.href) {
    return (
      <li>
        <a href={item.href} target="_blank" rel="noopener noreferrer" className={cls}>
          {body}
        </a>
      </li>
    );
  }
  return (
    <li>
      <Link to={item.to ?? '/calendrier'} className={cls}>
        {body}
      </Link>
    </li>
  );
}

// ----------------------------------------------------------------------------

function TachesWidget() {
  const query = useTachesList({ pageSize: 50 });

  // Tâches ouvertes uniquement, triées par échéance (le backend trie déjà
  // date_echeance ASC NULLS LAST, priorite DESC).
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
