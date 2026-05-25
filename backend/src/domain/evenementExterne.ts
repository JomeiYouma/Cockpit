/**
 * Cache local d'un événement Google Calendar.
 *
 * - `externalId` est l'ID Google (unique par compte).
 * - `attendees` est dénormalisé en JSONB (array d'emails) pour rester lisible
 *   sans table jonction.
 * - `dateSync` permet de détecter les caches stale côté job ou UI.
 */
export interface EvenementExterne {
  idEvenementExterne: number;
  idAccount: number;
  externalId: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  startTime: Date | null;
  endTime: Date | null;
  allDay: boolean;
  htmlLink: string | null;
  hangoutLink: string | null;
  organizer: string | null;
  attendees: string[];
  status: string | null;
  dateSync: Date;
}

export interface UpsertEvenementExterneInput {
  idAccount: number;
  externalId: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  startTime: Date | null;
  endTime: Date | null;
  allDay: boolean;
  htmlLink: string | null;
  hangoutLink: string | null;
  organizer: string | null;
  attendees: string[];
  status: string | null;
}
