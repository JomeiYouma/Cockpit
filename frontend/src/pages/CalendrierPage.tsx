import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { calendarApi } from '@/api/calendar';
import { tachesApi } from '@/api/taches';
import { evenementsApi } from '@/api/evenements';
import { ApiError } from '@/api/client';
import { cn } from '@/lib/cn';

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

/** Date → 'YYYY-MM-DD' en heure LOCALE (pas via toISOString qui décale en UTC). */
function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** Grille de 6 semaines (42 jours) couvrant le mois, démarrant un lundi. */
function buildMonthGrid(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7; // lundi = 0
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

interface DayItem {
  kind: 'event' | 'tache' | 'evenement';
  label: string;
  time: string | null;
  overdue?: boolean;
  href?: string;
  onClick?: () => void;
}

export function CalendrierPage() {
  const navigate = useNavigate();
  const today = new Date();
  const [cursor, setCursor] = useState({
    year: today.getFullYear(),
    month: today.getMonth(),
  });

  const weeks = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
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
    queryKey: ['calendar', 'range', rangeMin, rangeMax],
    queryFn: () => calendarApi.range(rangeMin, rangeMax),
  });

  const tachesQuery = useQuery({
    queryKey: ['taches', 'calendar', ymd(gridStart), ymd(gridEnd)],
    queryFn: () =>
      tachesApi.list({
        echeanceDu: ymd(gridStart),
        echeanceAu: ymd(gridEnd),
        pageSize: 300,
      }),
  });

  const evenementsQuery = useQuery({
    queryKey: ['evenements', 'calendar', ymd(gridStart), ymd(gridEnd)],
    queryFn: () =>
      evenementsApi.list({
        dateDebutDu: ymd(gridStart),
        dateDebutAu: ymd(gridEnd),
        ordre: 'date_asc',
        pageSize: 200,
      }),
  });

  // Bucket events + tâches par jour (clé YYYY-MM-DD)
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
        kind: 'event',
        label: e.summary || '(sans titre)',
        time: e.allDay ? null : timeFmt.format(new Date(e.start)),
        href: e.htmlLink ?? undefined,
      });
    }

    for (const ev of evenementsQuery.data?.items ?? []) {
      if (!ev.dateDebut) continue;
      push(ev.dateDebut.slice(0, 10), {
        kind: 'evenement',
        label: ev.nomEvenement,
        time: null,
        onClick: () => navigate(`/evenements/${ev.idEvenement}`),
      });
    }

    const todayKey = ymd(new Date());
    for (const t of tachesQuery.data?.items ?? []) {
      if (!t.dateEcheance) continue;
      if (t.statutTache === 'fait' || t.statutTache === 'annule') continue;
      push(t.dateEcheance, {
        kind: 'tache',
        label: t.titreTache,
        time: null,
        overdue: t.dateEcheance < todayKey,
        onClick: () => navigate('/taches'),
      });
    }

    // Trie : événements horodatés d'abord, puis le reste
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    }
    return map;
  }, [eventsQuery.data, tachesQuery.data, evenementsQuery.data, navigate]);

  const goPrev = () =>
    setCursor((c) =>
      c.month === 0 ? { year: c.year - 1, month: 11 } : { ...c, month: c.month - 1 },
    );
  const goNext = () =>
    setCursor((c) =>
      c.month === 11 ? { year: c.year + 1, month: 0 } : { ...c, month: c.month + 1 },
    );
  const goToday = () =>
    setCursor({ year: today.getFullYear(), month: today.getMonth() });

  const loading =
    eventsQuery.isLoading || tachesQuery.isLoading || evenementsQuery.isLoading;
  const calErr = eventsQuery.error;
  const isApiErr = calErr instanceof ApiError;
  const needsReconnect =
    isApiErr &&
    ((calErr as ApiError).status === 403 ||
      /refresh|scope|token|compte/i.test((calErr as ApiError).message));
  const todayKey = ymd(new Date());

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Calendrier</h1>
          <p className="text-sm text-ink-500">
            Agenda Google + échéances de tes tâches Cockpit.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={goToday}>
            Aujourd'hui
          </Button>
          <div className="flex items-center gap-1">
            <button
              onClick={goPrev}
              className="rounded-md p-1.5 text-ink-600 hover:bg-ink-100"
              aria-label="Mois précédent"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="min-w-[150px] text-center text-sm font-semibold capitalize text-ink-900">
              {MOIS[cursor.month]} {cursor.year}
            </span>
            <button
              onClick={goNext}
              className="rounded-md p-1.5 text-ink-600 hover:bg-ink-100"
              aria-label="Mois suivant"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-ink-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" /> Événement Google
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-violet-500" /> Événement Cockpit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Tâche à faire
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Tâche en retard
        </span>
      </div>

      {needsReconnect ? (
        <Card className="bg-amber-50">
          <p className="text-sm text-amber-800">
            Google Calendar non autorisé — le calendrier n'affiche que les tâches.{' '}
            <a
              href="/api/integrations/google/connect?sphere=perso"
              className="font-medium underline"
            >
              Reconnecter Google
            </a>
          </p>
        </Card>
      ) : null}

      {loading ? (
        <Skeleton className="h-[32rem] w-full" />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="grid grid-cols-7 border-b border-ink-200 bg-surface-2">
            {JOURS.map((j) => (
              <div
                key={j}
                className="px-2 py-2 text-center text-xs font-semibold uppercase tracking-wide text-ink-500"
              >
                {j}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {weeks.flat().map((day) => {
              const key = ymd(day);
              const inMonth = day.getMonth() === cursor.month;
              const isToday = key === todayKey;
              const items = itemsByDay.get(key) ?? [];
              const shown = items.slice(0, 3);
              const extra = items.length - shown.length;
              return (
                <div
                  key={key}
                  className={cn(
                    'min-h-[6.5rem] border-b border-r border-ink-200 p-1.5',
                    !inMonth && 'bg-ink-50',
                  )}
                >
                  <div className="mb-1 flex justify-end">
                    <span
                      className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs',
                        isToday
                          ? 'bg-brand-600 font-semibold text-white'
                          : inMonth
                            ? 'text-ink-700'
                            : 'text-ink-400',
                      )}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {shown.map((it, i) => (
                      <DayPill key={i} item={it} />
                    ))}
                    {extra > 0 ? (
                      <div className="px-1 text-[10px] text-ink-400">+{extra} autre{extra > 1 ? 's' : ''}</div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

function DayPill({ item }: { item: DayItem }) {
  const tone =
    item.kind === 'event'
      ? 'bg-brand-100 text-brand-800'
      : item.kind === 'evenement'
        ? 'bg-violet-100 text-violet-800'
        : item.overdue
          ? 'bg-red-100 text-red-800'
          : 'bg-amber-100 text-amber-800';

  const Icon =
    item.kind === 'event'
      ? CalendarDays
      : item.kind === 'evenement'
        ? Users
        : CheckSquare;

  const content = (
    <div
      className={cn(
        'flex items-center gap-1 truncate rounded px-1 py-0.5 text-[11px]',
        tone,
      )}
      title={item.label}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {item.time ? <span className="shrink-0 font-medium">{item.time}</span> : null}
      <span className="truncate">{item.label}</span>
    </div>
  );

  if (item.href) {
    return (
      <a href={item.href} target="_blank" rel="noopener noreferrer" className="block">
        {content}
      </a>
    );
  }
  if (item.onClick) {
    return (
      <button onClick={item.onClick} className="block w-full text-left">
        {content}
      </button>
    );
  }
  return content;
}
