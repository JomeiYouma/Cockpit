import { useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  Clock,
  ExternalLink,
  MapPin,
  Users,
  Video,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/LoadingSkeleton';
import { calendarApi, type CalendarEvent } from '@/api/calendar';
import { ApiError } from '@/api/client';

const dayFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const timeFmt = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
});

function dayKey(iso: string | null): string {
  if (!iso) return 'sans-date';
  return iso.slice(0, 10);
}

function formatDayLabel(key: string): string {
  if (key === 'sans-date') return 'Sans date';
  const d = new Date(`${key}T12:00:00`);
  const today = new Date();
  const todayKey = today.toISOString().slice(0, 10);
  const tomorrow = new Date(today.getTime() + 86_400_000).toISOString().slice(0, 10);
  if (key === todayKey) return `Aujourd'hui — ${dayFmt.format(d)}`;
  if (key === tomorrow) return `Demain — ${dayFmt.format(d)}`;
  return dayFmt.format(d);
}

export function CalendrierPage() {
  const query = useQuery({
    queryKey: ['calendar', 'upcoming'],
    queryFn: () => calendarApi.upcoming(50),
  });

  const events = query.data?.events ?? [];

  // Regroupe par jour, en gardant l'ordre (l'API renvoie déjà trié par startTime).
  const groups: { key: string; label: string; events: CalendarEvent[] }[] = [];
  for (const e of events) {
    const key = dayKey(e.start);
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, label: formatDayLabel(key), events: [] };
      groups.push(group);
    }
    group.events.push(e);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">Calendrier</h1>
        <p className="text-sm text-ink-500">
          Tes prochains événements Google Calendar (agenda principal).
        </p>
      </div>

      {query.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <CalendarError error={query.error} />
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarDays className="h-8 w-8" />}
            title="Aucun événement à venir"
            description="Ton agenda Google est vide pour la période à venir."
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.key}>
              <h2 className="mb-2 text-sm font-semibold capitalize text-ink-700">
                {group.label}
              </h2>
              <ul className="space-y-2">
                {group.events.map((e) => (
                  <EventRow key={e.id} event={e} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CalendarError({ error }: { error: unknown }) {
  const isApi = error instanceof ApiError;
  const msg = isApi ? error.message : 'Erreur de chargement du calendrier';
  // 403 typique : scope insuffisant ou compte Google non connecté
  const needsReconnect =
    isApi && (error.status === 403 || /refresh|scope|token/i.test(error.message));

  return (
    <Card>
      <EmptyState
        icon={<CalendarDays className="h-8 w-8 text-red-500" />}
        title={needsReconnect ? 'Google Calendar non autorisé' : 'Erreur'}
        description={
          needsReconnect
            ? "Reconnecte ton compte Google pour autoriser l'accès au calendrier (scope calendar.readonly)."
            : msg
        }
        action={
          needsReconnect ? (
            <Button
              onClick={() => {
                window.location.href = '/api/integrations/google/connect';
              }}
            >
              Reconnecter Google
            </Button>
          ) : undefined
        }
      />
    </Card>
  );
}

function EventRow({ event }: { event: CalendarEvent }) {
  const timeLabel = event.allDay
    ? 'Toute la journée'
    : event.start
      ? `${timeFmt.format(new Date(event.start))}${
          event.end ? ` – ${timeFmt.format(new Date(event.end))}` : ''
        }`
      : '';

  return (
    <li className="card-base flex items-start gap-3 p-3">
      <div className="flex w-20 shrink-0 flex-col items-center justify-center rounded-md bg-brand-50 px-2 py-1.5 text-center">
        <Clock className="h-3.5 w-3.5 text-brand-600" />
        <span className="mt-0.5 text-xs font-medium text-brand-700">
          {event.allDay ? 'Journée' : timeFmt.format(new Date(event.start ?? Date.now()))}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm font-medium text-ink-900">
            {event.summary || '(sans titre)'}
          </span>
          {event.status === 'cancelled' ? (
            <Badge tone="danger">Annulé</Badge>
          ) : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-500">
          <span>{timeLabel}</span>
          {event.location ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {event.location}
            </span>
          ) : null}
          {event.attendees.length > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {event.attendees.length}
            </span>
          ) : null}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-3">
          {event.hangoutLink ? (
            <a
              href={event.hangoutLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
            >
              <Video className="h-3 w-3" />
              Rejoindre la visio
            </a>
          ) : null}
          {event.htmlLink ? (
            <a
              href={event.htmlLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-ink-500 hover:text-ink-800 hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              Ouvrir dans Google Agenda
            </a>
          ) : null}
        </div>
      </div>
    </li>
  );
}
