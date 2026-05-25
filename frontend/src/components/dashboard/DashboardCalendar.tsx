import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronRight as ChevronRightSm,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { SyncIndicator } from '@/components/ui/SyncIndicator';
import { calendarApi } from '@/api/calendar';
import { evenementsApi } from '@/api/evenements';
import { tachesApi } from '@/api/taches';
import { ApiError } from '@/api/client';
import { cn } from '@/lib/cn';

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const JOURS = ['lu', 'ma', 'me', 'je', 've', 'sa', 'di'];

const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const longDayFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

type Kind = 'google' | 'cockpit' | 'tache';

interface DayItem {
  kind: Kind;
  label: string;
  time: string | null;
  overdue: boolean;
  href?: string;
  to?: string;
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

function buildMonthGrid(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const cur = new Date(year, month, 1 - startOffset);
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const week: Date[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(new Date(cur));
      cur.setDate(cur.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function DashboardCalendar() {
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState<string>(() => ymd(new Date()));

  const weeks = useMemo(
    () => buildMonthGrid(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );
  const gridStart = weeks[0]![0]!;
  const gridEnd = weeks[5]![6]!;

  const rangeMin = new Date(
    gridStart.getFullYear(),
    gridStart.getMonth(),
    gridStart.getDate(),
  ).toISOString();
  const rangeMax = new Date(
    gridEnd.getFullYear(),
    gridEnd.getMonth(),
    gridEnd.getDate(),
    23,
    59,
    59,
  ).toISOString();

  const eventsQuery = useQuery({
    queryKey: ['dashboard-calendar', 'google', rangeMin, rangeMax],
    queryFn: () => calendarApi.range(rangeMin, rangeMax),
    retry: false,
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
  const evenementsQuery = useQuery({
    queryKey: ['dashboard-calendar', 'cockpit', ymd(gridStart), ymd(gridEnd)],
    queryFn: () =>
      evenementsApi.list({
        dateDebutDu: ymd(gridStart),
        dateDebutAu: ymd(gridEnd),
        ordre: 'date_asc',
        pageSize: 200,
      }),
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });
  const tachesQuery = useQuery({
    queryKey: ['dashboard-calendar', 'taches', ymd(gridStart), ymd(gridEnd)],
    queryFn: () =>
      tachesApi.list({
        echeanceDu: ymd(gridStart),
        echeanceAu: ymd(gridEnd),
        pageSize: 300,
      }),
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });

  const todayKey = ymd(new Date());

  const itemsByDay = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    const push = (key: string, item: DayItem) => {
      const arr = map.get(key) ?? [];
      arr.push(item);
      map.set(key, arr);
    };
    for (const e of eventsQuery.data?.events ?? []) {
      if (!e.start) continue;
      const key = e.allDay ? e.start.slice(0, 10) : ymd(new Date(e.start));
      push(key, {
        kind: 'google',
        label: e.summary || '(sans titre)',
        time: e.allDay ? null : timeFmt.format(new Date(e.start)),
        overdue: false,
        href: e.htmlLink ?? undefined,
      });
    }
    for (const ev of evenementsQuery.data?.items ?? []) {
      if (!ev.dateDebut) continue;
      push(ev.dateDebut.slice(0, 10), {
        kind: 'cockpit',
        label: ev.nomEvenement,
        time: null,
        overdue: false,
        to: `/evenements/${ev.idEvenement}`,
      });
    }
    for (const t of tachesQuery.data?.items ?? []) {
      if (!t.dateEcheance) continue;
      if (t.statutTache === 'fait' || t.statutTache === 'annule') continue;
      push(t.dateEcheance, {
        kind: 'tache',
        label: t.titreTache,
        time: null,
        overdue: t.dateEcheance < todayKey,
        to: '/taches',
      });
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.time ?? '~').localeCompare(b.time ?? '~'));
    }
    return map;
  }, [eventsQuery.data, evenementsQuery.data, tachesQuery.data, todayKey]);

  // Grille rendue immédiatement (cases du mois calculées localement). Les
  // pastilles s'incrémentent à mesure que les queries résolvent — on signale
  // l'attente via un pill "Sync …" plutôt que de cacher tout l'écran.
  const cockpitSyncing =
    (evenementsQuery.isFetching && !evenementsQuery.isError) ||
    (tachesQuery.isFetching && !tachesQuery.isError);
  const googleSyncing = eventsQuery.isFetching && !eventsQuery.isError;
  const calErr = eventsQuery.error;
  const needsReconnect =
    calErr instanceof ApiError &&
    (calErr.status === 403 || /refresh|scope|token|compte/i.test(calErr.message));

  const goPrev = () =>
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1));
  const goNext = () =>
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1));
  const goToday = () => {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(ymd(now));
  };

  const selectedDate = new Date(`${selected}T00:00:00`);
  const selectedItems = itemsByDay.get(selected) ?? [];

  return (
    <Card className="p-0">
      <div className="grid gap-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* --- Grille mensuelle --- */}
        <div className="border-b border-ink-200 p-4 md:border-b-0 md:border-r">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <CalendarDays className="h-4 w-4 text-brand-600" />
              <h2 className="text-sm font-semibold capitalize text-ink-900">
                {MOIS[cursor.getMonth()]} {cursor.getFullYear()}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={goToday}
                className="rounded-md px-2 py-1 text-xs font-medium text-ink-600 hover:bg-ink-100"
              >
                Aujourd'hui
              </button>
              <button
                onClick={goPrev}
                className="rounded-md p-1 text-ink-600 hover:bg-ink-100"
                aria-label="Mois précédent"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={goNext}
                className="rounded-md p-1 text-ink-600 hover:bg-ink-100"
                aria-label="Mois suivant"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wide text-ink-400">
            {JOURS.map((j) => (
              <div key={j} className="pb-1.5">
                {j}
              </div>
            ))}
          </div>
              <div className="grid grid-cols-7 gap-y-1">
                {weeks.flat().map((day) => {
                  const key = ymd(day);
                  const inMonth = day.getMonth() === cursor.getMonth();
                  const isToday = key === todayKey;
                  const isSelected = key === selected;
                  const items = itemsByDay.get(key) ?? [];
                  const kinds = new Set<Kind | 'overdue'>();
                  for (const it of items) {
                    if (it.kind === 'tache' && it.overdue) kinds.add('overdue');
                    else kinds.add(it.kind);
                  }
                  return (
                    <button
                      key={key}
                      onClick={() => setSelected(key)}
                      className={cn(
                        'group relative mx-auto flex h-9 w-9 flex-col items-center justify-center rounded-full text-sm transition-colors',
                        !inMonth && 'text-ink-300',
                        inMonth && !isToday && !isSelected && 'text-ink-700 hover:bg-ink-100',
                        isToday && 'bg-brand-500 font-semibold text-white hover:bg-brand-600',
                        isSelected && !isToday &&
                          'ring-2 ring-brand-400 ring-offset-1 ring-offset-surface text-ink-900',
                      )}
                      aria-label={key}
                      aria-pressed={isSelected}
                    >
                      <span className="leading-none">{day.getDate()}</span>
                      {kinds.size > 0 ? (
                        <span className="absolute -bottom-0.5 flex items-center gap-0.5">
                          {kinds.has('google') ? (
                            <span
                              className={cn(
                                'h-1 w-1 rounded-full',
                                isToday ? 'bg-white' : 'bg-brand-500',
                              )}
                            />
                          ) : null}
                          {kinds.has('cockpit') ? (
                            <span
                              className={cn(
                                'h-1 w-1 rounded-full',
                                isToday ? 'bg-white' : 'bg-violet-500',
                              )}
                            />
                          ) : null}
                          {kinds.has('tache') ? (
                            <span
                              className={cn(
                                'h-1 w-1 rounded-full',
                                isToday ? 'bg-white' : 'bg-amber-500',
                              )}
                            />
                          ) : null}
                          {kinds.has('overdue') ? (
                            <span
                              className={cn(
                                'h-1 w-1 rounded-full',
                                isToday ? 'bg-white' : 'bg-red-500',
                              )}
                            />
                          ) : null}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-500">
            <LegendDot color="bg-brand-500" label="Google" />
            <LegendDot color="bg-violet-500" label="Cockpit" />
            <LegendDot color="bg-amber-500" label="Tâche" />
            <LegendDot color="bg-red-500" label="Retard" />
            {cockpitSyncing ? <SyncIndicator label="Cockpit…" /> : null}
            {googleSyncing ? <SyncIndicator label="Sync Google…" /> : null}
          </div>

          {needsReconnect ? (
            <p className="mt-2 text-[11px] text-amber-700">
              Google Calendar non connecté —{' '}
              <a
                href="/api/integrations/google/connect?sphere=perso"
                className="font-medium underline"
              >
                reconnecter
              </a>
            </p>
          ) : null}
        </div>

        {/* --- Liste du jour sélectionné --- */}
        <div className="flex flex-col p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold capitalize text-ink-900">
              {longDayFmt.format(selectedDate)}
            </h3>
            <Link
              to="/calendrier"
              className="inline-flex items-center gap-0.5 text-xs font-medium text-brand-700 hover:underline"
            >
              Agenda
              <ChevronRightSm className="h-3.5 w-3.5" />
            </Link>
          </div>
          {selectedItems.length === 0 ? (
            <p className="flex flex-1 items-center justify-center text-center text-sm text-ink-400">
              Rien de prévu ce jour-là.
            </p>
          ) : (
            <ul className="-mr-2 flex-1 divide-y divide-ink-100 overflow-y-auto pr-2">
              {selectedItems.map((it, i) => (
                <DayItemRow key={i} item={it} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={cn('h-1.5 w-1.5 rounded-full', color)} />
      {label}
    </span>
  );
}

function DayItemRow({ item }: { item: DayItem }) {
  const navigate = useNavigate();
  const Icon =
    item.kind === 'google'
      ? CalendarDays
      : item.kind === 'cockpit'
        ? Users
        : CheckSquare;
  const dotColor =
    item.kind === 'google'
      ? 'bg-brand-500'
      : item.kind === 'cockpit'
        ? 'bg-violet-500'
        : item.overdue
          ? 'bg-red-500'
          : 'bg-amber-500';
  const tone =
    item.kind === 'google'
      ? 'text-brand-700'
      : item.kind === 'cockpit'
        ? 'text-violet-700'
        : item.overdue
          ? 'text-red-600'
          : 'text-amber-700';

  const handleClick = () => {
    if (item.href) {
      window.open(item.href, '_blank', 'noopener,noreferrer');
    } else if (item.to) {
      navigate(item.to);
    }
  };
  const interactive = !!item.href || !!item.to;

  return (
    <li>
      <button
        onClick={interactive ? handleClick : undefined}
        disabled={!interactive}
        className={cn(
          'flex w-full items-start gap-2 px-1 py-2 text-left transition-colors',
          interactive && 'hover:bg-ink-50',
        )}
      >
        <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', dotColor)} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-ink-900">
            {item.label}
          </div>
          <div className={cn('mt-0.5 flex items-center gap-1 text-xs', tone)}>
            <Icon className="h-3 w-3" />
            {item.time ? <span className="font-medium">{item.time}</span> : null}
            {item.overdue ? <span>en retard</span> : null}
            {!item.time && !item.overdue ? (
              <span className="capitalize">{item.kind === 'google' ? 'événement' : item.kind === 'cockpit' ? 'événement Cockpit' : 'tâche'}</span>
            ) : null}
          </div>
        </div>
      </button>
    </li>
  );
}
