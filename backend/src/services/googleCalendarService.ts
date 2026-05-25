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
 * Sync Google Calendar → cache local `evenements_externes`. Les routes
 * `/api/calendar/*` lisent **uniquement** ce cache (instantané) ; le sync
 * est fait par le cron `syncGoogleCalendar` et en fire-and-forget après la
 * connexion d'un nouveau compte Google.
 *
 * Évite la latence de 2-5s par chargement de calendrier qu'on avait quand
 * chaque GET `/range` faisait un appel live à l'API Google.
 */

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
   * Liste les événements en cache dans [timeMin, timeMax] pour TOUS les
   * comptes Google de l'utilisateur. Si le cache est vide pour ses comptes,
   * déclenche un sync fire-and-forget en arrière-plan et renvoie [].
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

    // Cache cold ? On déclenche un sync en arrière-plan (le user verra les
    // events au prochain rafraîchissement, en général < 5s plus tard).
    if (cached.length === 0) {
      for (const acc of accounts) {
        const count = await evenementExterneRepository.countByAccount(acc.idAccount);
        if (count === 0) {
          void syncAccount(acc.idAccount).catch((err) =>
            logger.warn({ err, idAccount: acc.idAccount }, 'Sync calendar cold-start échoué'),
          );
        }
      }
    }

    return cached.map(externeToEvent);
  },

  /** Idem mais pour les N prochains événements futurs (widget dashboard). */
  async listUpcoming(actor: User, maxResults = 25): Promise<CalendarEvent[]> {
    const accounts = await emailAccountRepository.listGmailByUser(actor.idUser);
    if (accounts.length === 0) return [];
    const accountIds = accounts.map((a) => a.idAccount);
    const cached = await evenementExterneRepository.listUpcoming(accountIds, maxResults);
    return cached.map(externeToEvent);
  },

  /**
   * Sync explicite d'un compte (force). Utilisé par l'endpoint `/sync` et
   * par le cron. Fenêtre par défaut : 1 mois en arrière → 6 mois en avant.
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
 * Implémentation du sync : fetch Google Calendar dans une fenêtre temporelle,
 * upsert dans le cache, supprime les events disparus côté Google. Le repo
 * fait tout en transaction.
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

  // L'API Google plafonne à 2500 events par appel — largement suffisant pour
  // une fenêtre de 7 mois pour un utilisateur perso.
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
