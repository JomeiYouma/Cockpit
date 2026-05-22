import { apiGet } from './client';

export interface CalendarEvent {
  id: string;
  summary: string | null;
  description: string | null;
  location: string | null;
  start: string | null;
  end: string | null;
  allDay: boolean;
  htmlLink: string | null;
  hangoutLink: string | null;
  organizer: string | null;
  attendees: string[];
  status: string | null;
}

export const calendarApi = {
  upcoming: (maxResults?: number) =>
    apiGet<{ events: CalendarEvent[] }>('/api/calendar/upcoming', { maxResults }),

  range: (timeMin: string, timeMax: string) =>
    apiGet<{ events: CalendarEvent[] }>('/api/calendar/range', { timeMin, timeMax }),
};
