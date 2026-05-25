import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Plus,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { SyncIndicator } from '@/components/ui/SyncIndicator';
import { EvenementForm } from '@/components/evenements/EvenementForm';
import { calendarApi } from '@/api/calendar';
import { tachesApi } from '@/api/taches';
import { evenementsApi, type CreateEvenementInput } from '@/api/evenements';
import { ApiError } from '@/api/client';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/cn';

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

const timeFmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

type ViewMode = 'mois' | 'semaine';

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** Lundi de la semaine contenant `d`. */
function weekStart(d: Date): Date {
  const offset = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset);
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

function buildWeek(anchor: Date): Date[] {
  const start = weekStart(anchor);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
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
  const qc = useQueryClient();
  const [view, setView] = useState<ViewMode>('mois');
  const [cursor, setCursor] = useState(() => new Date());
  const [createDate, setCreateDate] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const monthWeeks = useMemo(
    () => buildMonthGrid(cursor.getFullYear(), cursor.getMonth()),
    [cursor],
  );
  const week = useMemo(() => buildWeek(cursor), [cursor]);

  const gridStart = view === 'mois' ? monthWeeks[0]![0]! : week[0]!;
  const gridEnd = view === 'mois' ? monthWeeks[5]![6]! : week[6]!;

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
    retry: false,
    // Garde les events du mois précédent pendant le fetch — évite que la
    // grille flashe vide à chaque changement de mois.
    placeholderData: (previous) => previous,
    staleTime: 60_000,
  });
  const tachesQuery = useQuery({
    queryKey: ['taches', 'calendar', ymd(gridStart), ymd(gridEnd)],
    queryFn: () =>
      tachesApi.list({
        echeanceDu: ymd(gridStart),
        echeanceAu: ymd(gridEnd),
        pageSize: 300,
      }),
    placeholderData: (previous) => previous,
    staleTime: 30_000,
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
    placeholderData: (previous) => previous,
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      evenementsApi.create(input as unknown as CreateEvenementInput),
    onSuccess: () => {
      toast.success('Événement créé');
      qc.invalidateQueries({ queryKey: ['evenements', 'calendar'] });
      setCreateOpen(false);
    },
    onError: (err) => {
      toast.error('Création impossible', err instanceof Error ? err.message : 'Erreur');
    },
  });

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
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    }
    return map;
  }, [eventsQuery.data, tachesQuery.data, evenementsQuery.data, navigate]);

  const step = (dir: 1 | -1) => {
    setCursor((c) => {
      const d = new Date(c);
      if (view === 'mois') d.setMonth(d.getMonth() + dir);
      else d.setDate(d.getDate() + dir * 7);
      return d;
    });
  };

  const openCreate = (date?: string) => {
    setCreateDate(date ?? null);
    setCreateOpen(true);
  };

  // La grille (cases du mois/semaine) est rendue immédiatement — elle ne
  // dépend d'aucune donnée serveur, juste du cursor. Les pastilles d'items
  // apparaissent progressivement à mesure que chaque query résout. On
  // signale uniquement avec un pill "Sync …" pour ne pas surprendre.
  const cockpitSyncing =
    (tachesQuery.isFetching && !tachesQuery.isError) ||
    (evenementsQuery.isFetching && !evenementsQuery.isError);
  const googleSyncing = eventsQuery.isFetching && !eventsQuery.isError;
  const calErr = eventsQuery.error;
  const needsReconnect =
    calErr instanceof ApiError &&
    (calErr.status === 403 || /refresh|scope|token|compte/i.test(calErr.message));
  const todayKey = ymd(new Date());

  const periodLabel =
    view === 'mois'
      ? `${MOIS[cursor.getMonth()]} ${cursor.getFullYear()}`
      : `Semaine du ${week[0]!.getDate()} ${MOIS[week[0]!.getMonth()]}`;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink-900">Calendrier</h1>
          <p className="text-sm text-ink-500">
            Agenda Google + événements Cockpit + échéances de tâches.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-md border border-ink-300">
            {(['mois', 'semaine'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  'px-3 py-1.5 text-sm capitalize transition-colors',
                  view === v
                    ? 'bg-brand-600 text-white'
                    : 'bg-surface text-ink-600 hover:bg-ink-100',
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => openCreate()}
          >
            Événement
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" onClick={() => setCursor(new Date())}>
            Aujourd'hui
          </Button>
          <button
            onClick={() => step(-1)}
            className="rounded-md p-1.5 text-ink-600 hover:bg-ink-100"
            aria-label="Précédent"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="min-w-[180px] text-center text-sm font-semibold capitalize text-ink-900">
            {periodLabel}
          </span>
          <button
            onClick={() => step(1)}
            className="rounded-md p-1.5 text-ink-600 hover:bg-ink-100"
            aria-label="Suivant"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-500">
          <Legend color="bg-brand-500" label="Google" />
          <Legend color="bg-violet-500" label="Cockpit" />
          <Legend color="bg-amber-500" label="Tâche" />
          <Legend color="bg-red-500" label="En retard" />
          {cockpitSyncing ? <SyncIndicator label="Cockpit…" /> : null}
          {googleSyncing ? <SyncIndicator label="Sync Google…" /> : null}
        </div>
      </div>

      {needsReconnect ? (
        <Card className="bg-amber-50">
          <p className="text-sm text-amber-800">
            Google Calendar non autorisé — seuls les événements Cockpit et les
            tâches s'affichent.{' '}
            <a
              href="/api/integrations/google/connect?sphere=perso"
              className="font-medium underline"
            >
              Reconnecter Google
            </a>
          </p>
        </Card>
      ) : null}

      {view === 'mois' ? (
        <MonthGrid
          weeks={monthWeeks}
          month={cursor.getMonth()}
          todayKey={todayKey}
          itemsByDay={itemsByDay}
          onDayClick={(d) => openCreate(ymd(d))}
        />
      ) : (
        <WeekGrid
          days={week}
          todayKey={todayKey}
          itemsByDay={itemsByDay}
          onDayClick={(d) => openCreate(ymd(d))}
        />
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvel événement"
        size="lg"
      >
        <EvenementForm
          defaultDate={createDate ?? undefined}
          loading={createMutation.isPending}
          onCancel={() => setCreateOpen(false)}
          onSubmit={(input) => createMutation.mutate(input)}
          submitLabel="Créer l'événement"
        />
      </Modal>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('h-2.5 w-2.5 rounded-sm', color)} />
      {label}
    </span>
  );
}

// ----------------------------------------------------------------------------

interface GridProps {
  todayKey: string;
  itemsByDay: Map<string, DayItem[]>;
  onDayClick: (d: Date) => void;
}

function MonthGrid({
  weeks,
  month,
  todayKey,
  itemsByDay,
  onDayClick,
}: GridProps & { weeks: Date[][]; month: number }) {
  return (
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
          const inMonth = day.getMonth() === month;
          const isToday = key === todayKey;
          const items = itemsByDay.get(key) ?? [];
          const shown = items.slice(0, 3);
          const extra = items.length - shown.length;
          return (
            <div
              key={key}
              onClick={() => onDayClick(day)}
              className={cn(
                'min-h-[6.5rem] cursor-pointer border-b border-r border-ink-200 p-1.5 hover:bg-ink-50',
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
                  <div className="px-1 text-[10px] text-ink-400">
                    +{extra} autre{extra > 1 ? 's' : ''}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function WeekGrid({
  days,
  todayKey,
  itemsByDay,
  onDayClick,
}: GridProps & { days: Date[] }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="grid grid-cols-7">
        {days.map((day) => {
          const key = ymd(day);
          const isToday = key === todayKey;
          const items = itemsByDay.get(key) ?? [];
          return (
            <div
              key={key}
              className="min-h-[22rem] border-r border-ink-200 last:border-r-0"
            >
              <button
                onClick={() => onDayClick(day)}
                className={cn(
                  'flex w-full items-center justify-between border-b border-ink-200 px-2 py-2 text-left hover:bg-ink-50',
                  isToday && 'bg-brand-50',
                )}
              >
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                  {JOURS[(day.getDay() + 6) % 7]}
                </span>
                <span
                  className={cn(
                    'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs',
                    isToday ? 'bg-brand-600 font-semibold text-white' : 'text-ink-700',
                  )}
                >
                  {day.getDate()}
                </span>
              </button>
              <div className="space-y-1 p-1.5">
                {items.length === 0 ? (
                  <div className="px-1 py-2 text-[11px] text-ink-300">—</div>
                ) : (
                  items.map((it, i) => <DayPill key={i} item={it} />)
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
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
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
        onClick={(e) => e.stopPropagation()}
      >
        {content}
      </a>
    );
  }
  if (item.onClick) {
    return (
      <button
        onClick={(e) => {
          e.stopPropagation();
          item.onClick?.();
        }}
        className="block w-full text-left"
      >
        {content}
      </button>
    );
  }
  return content;
}
