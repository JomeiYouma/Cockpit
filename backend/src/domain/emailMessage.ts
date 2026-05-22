import type { EmailCategorie, EmailSphere } from './emailAccount';

export interface EmailThread {
  idThread: number;
  idAccount: number;
  externalId: string;
  subject: string | null;
  snippet: string | null;
  dateDernier: Date | null;
  nbMessages: number;
  lu: boolean;
  important: boolean;
  categorie: EmailCategorie;
  labels: string[];
  contactAssocie: number | null;
  dateSync: Date;
}

export interface EmailMessage {
  idMessage: number;
  idThread: number;
  idAccount: number;
  externalId: string;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: Date | null;
  snippet: string | null;
  lu: boolean;
  categorie: EmailCategorie;
  labels: string[];
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  contactAssocie: number | null;
  dateSync: Date;
}

/** Thread enrichi des infos de compte (pour l'affichage inbox multi-comptes). */
export interface EmailThreadWithAccount extends EmailThread {
  accountEmail: string;
  accountSphere: EmailSphere;
}

export interface ListThreadsFilters {
  idAccount?: number;
  sphere?: EmailSphere;
  categorie?: EmailCategorie;
  q?: string;
  unreadOnly?: boolean;
  contactAssocie?: number;
  page: number;
  pageSize: number;
}
