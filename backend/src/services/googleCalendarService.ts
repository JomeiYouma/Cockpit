import { google } from 'googleapis';
import { getOAuth2ClientForAccount } from '../lib/gmailClient';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { evenementExterneRepository } from '../repositories/evenementExterneRepository';
import { logger } from '../config/logger';
import type { User } from '../domain/user';
import type {
  EvenementExterne,
  UpsertEvenementExterneInput,
} from '../domain/evenementExterne';

/**
 * Google Calendar sync → local `evenements_externes` cache. The
 * `/api/calendar/*` routes read **only** from this cache (instant); the sync
 * is done by the `syncGoogleCalendar` cron job, and fire-and-forget after a
 * new Google account is connected.
 *
 * Avoids the 2-5 s latency per calendar load seen when every GET `/range`
 * made a live call to the Google API.
 */

export interface CalendarEvent {
  id: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  /** ISO datetime, or date (YYYY-MM-DD) for all-day events. */
  start: string | null;
  end: string | null;
  allDay: boolean;
  htmlLink: string | null;
  hangoutLink: string | null;
  organizer: string | null;
  attendees: string[];
  status: string | null;
}

function externeToEvent(e: EvenementExterne): CalendarEvent {
  return {
    id: e.externalId,
    summary: e.summary,
    description: e.description,
    location: e.location,
    start: e.startTime ? e.startTime.toISOString() : null,
    end: e.endTime ? e.endTime.toISOString() : null,
    allDay: e.allDay,
    htmlLink: e.htmlLink,
    hangoutLink: e.hangoutLink,
    organizer: e.organizer,
    attendees: e.attendees,
    status: e.status,
  };
}

export const googleCalendarService = {
  /**
   * Lists the cached events in [timeMin, timeMax] for ALL of the user's
   * Google accounts. If the cache is empty for those accounts, triggers a
   * fire-and-forget background sync and returns [].
   */
  async listRange(
    actor: User,
    timeMin: string,
    timeMax: string,
  ): Promise<CalendarEvent[]> {
    const accounts = await emailAccountRepository.listGmailByUser(actor.idUser);
    if (accounts.length === 0) return [];
    const accountIds = accounts.map((a) => a.idAccount);

    const cached = await evenementExterneRepository.listRange(accountIds, timeMin, timeMax);

    // Cold cache? Trigger a background sync (the user sees the events on
    // the next refresh, usually less than 5 s later).
    if (cached.length === 0) {
      for (const acc of accounts) {
        const count = await evenementExterneRepository.countByAccount(acc.idAccount);
        if (count === 0) {
          void syncAccount(acc.idAccount).catch((err) =>
            logger.warn({ err, idAccount: acc.idAccount }, 'Calendar cold-start sync failed'),
          );
        }
      }
    }

    return cached.map(externeToEvent);
  },

  /** Same, for the next N upcoming events (dashboard widget). */
  async listUpcoming(actor: User, maxResults = 25): Promise<CalendarEvent[]> {
    const accounts = await emailAccountRepository.listGmailByUser(actor.idUser);
    if (accounts.length === 0) return [];
    const accountIds = accounts.map((a) => a.idAccount);
    const cached = await evenementExterneRepository.listUpcoming(accountIds, maxResults);
    return cached.map(externeToEvent);
  },

  /**
   * Explicit (forced) sync of an account. Used by the `/sync` endpoint and by
   * the cron job. Default window: 1 month back → 6 months ahead.
   */
  async syncAccount(
    idAccount: number,
    monthsBack = 1,
    monthsAhead = 6,
  ): Promise<{ upserted: number; deleted: number }> {
    return syncAccount(idAccount, monthsBack, monthsAhead);
  },
};

/**
 * Sync implementation: fetches Google Calendar over a time window, upserts
 * into the cache and deletes events that disappeared on the Google side.
 * The repository does it all in one transaction.
 */
async function syncAccount(
  idAccount: number,
  monthsBack = 1,
  monthsAhead = 6,
): Promise<{ upserted: number; deleted: number }> {
  const now = new Date();
  const windowStart = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const windowEnd = new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1);

  const auth = await getOAuth2ClientForAccount(idAccount);
  const calendar = google.calendar({ version: 'v3', auth });

  // The Google API caps results at 2500 events per call: plenty for a
  // 7-month window for a personal user.
  const resp = await calendar.events.list({
    calendarId: 'primary',
    timeMin: windowStart.toISOString(),
    timeMax: windowEnd.toISOString(),
    maxResults: 2500,
    singleEvents: true,
    orderBy: 'startTime',
  });

  const events: UpsertEvenementExterneInput[] = (resp.data.items ?? [])
    .filter((e) => !!e.id)
    .map((e) => {
      const allDay = !!e.start?.date && !e.start?.dateTime;
      const startStr = e.start?.dateTime ?? e.start?.date ?? null;
      const endStr = e.end?.dateTime ?? e.end?.date ?? null;
      return {
        idAccount,
        externalId: e.id!,
        summary: e.summary ?? null,
        description: e.description ?? null,
        location: e.location ?? null,
        startTime: startStr ? new Date(startStr) : null,
        endTime: endStr ? new Date(endStr) : null,
        allDay,
        htmlLink: e.htmlLink ?? null,
        hangoutLink: e.hangoutLink ?? null,
        organizer: e.organizer?.email ?? null,
        attendees: (e.attendees ?? [])
          .map((a) => a.email)
          .filter((x): x is string => !!x),
        status: e.status ?? null,
      };
    });

  return evenementExterneRepository.replaceWindow(idAccount, windowStart, windowEnd, events);
}
