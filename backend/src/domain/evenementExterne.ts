/**
 * Local cache of a Google Calendar event.
 *
 * - `externalId` is the Google ID (unique per account).
 * - `attendees` is denormalised as JSONB (array of e-mails) to stay readable
 *   without a join table.
 * - `dateSync` lets the job or the UI detect stale cache entries.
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
