import { google } from 'googleapis';
import { getOAuth2ClientForUser } from '../lib/gmailClient';
import type { User } from '../domain/user';

export interface CalendarEvent {
  id: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  /** ISO datetime, ou date (YYYY-MM-DD) pour les événements all-day. */
  start: string | null;
  end: string | null;
  allDay: boolean;
  htmlLink: string | null;
  hangoutLink: string | null;
  organizer: string | null;
  attendees: string[];
  status: string | null;
}

/**
 * Lecture du Google Calendar de l'utilisateur. Utilise le même OAuth2Client
 * que Gmail (scope calendar.readonly).
 */
export const googleCalendarService = {
  /**
   * Liste les prochains événements du calendrier principal, à partir de maintenant.
   * `singleEvents` éclate les récurrences en occurrences individuelles.
   */
  async listUpcoming(actor: User, maxResults = 25): Promise<CalendarEvent[]> {
    const auth = await getOAuth2ClientForUser(actor.idUser);
    const calendar = google.calendar({ version: 'v3', auth });

    const resp = await calendar.events.list({
      calendarId: 'primary',
      timeMin: new Date().toISOString(),
      maxResults,
      singleEvents: true,
      orderBy: 'startTime',
    });

    return (resp.data.items ?? []).map(mapEvent);
  },

  /**
   * Liste les événements dans une fenêtre [timeMin, timeMax].
   * Dates attendues en ISO. Utile pour une vue mensuelle/hebdo.
   */
  async listRange(
    actor: User,
    timeMin: string,
    timeMax: string,
    maxResults = 250,
  ): Promise<CalendarEvent[]> {
    const auth = await getOAuth2ClientForUser(actor.idUser);
    const calendar = google.calendar({ version: 'v3', auth });

    const resp = await calendar.events.list({
      calendarId: 'primary',
      timeMin,
      timeMax,
      maxResults,
      singleEvents: true,
      orderBy: 'startTime',
    });

    return (resp.data.items ?? []).map(mapEvent);
  },
};

function mapEvent(e: import('googleapis').calendar_v3.Schema$Event): CalendarEvent {
  const allDay = !!e.start?.date && !e.start?.dateTime;
  return {
    id: e.id ?? '',
    summary: e.summary ?? null,
    description: e.description ?? null,
    location: e.location ?? null,
    start: e.start?.dateTime ?? e.start?.date ?? null,
    end: e.end?.dateTime ?? e.end?.date ?? null,
    allDay,
    htmlLink: e.htmlLink ?? null,
    hangoutLink: e.hangoutLink ?? null,
    organizer: e.organizer?.email ?? null,
    attendees: (e.attendees ?? [])
      .map((a) => a.email)
      .filter((x): x is string => !!x),
    status: e.status ?? null,
  };
}
