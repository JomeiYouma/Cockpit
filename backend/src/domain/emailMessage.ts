export interface EmailThread {
  idThread: string;
  idUser: number;
  subject: string | null;
  snippet: string | null;
  dateDernier: Date | null;
  nbMessages: number;
  lu: boolean;
  important: boolean;
  labels: string[];
  contactAssocie: number | null;
  dateSync: Date;
}

export interface EmailMessage {
  idMessage: string;
  idThread: string;
  idUser: number;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: Date | null;
  snippet: string | null;
  lu: boolean;
  labels: string[];
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  contactAssocie: number | null;
  dateSync: Date;
}

export interface ListThreadsFilters {
  q?: string;
  unreadOnly?: boolean;
  contactAssocie?: number;
  page: number;
  pageSize: number;
}
