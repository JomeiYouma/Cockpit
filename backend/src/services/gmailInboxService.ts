import { google, type gmail_v1 } from 'googleapis';
import { getOAuth2ClientForAccount } from '../lib/gmailClient';
import { emailRepository } from '../repositories/emailRepository';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { contactRepository } from '../repositories/contactRepository';
import { NotFoundError, ForbiddenError } from '../lib/errors';
import { logger } from '../config/logger';
import type { EmailCategorie } from '../domain/emailAccount';
import type {
  EmailMessage,
  EmailThread,
  EmailThreadWithAccount,
  ListThreadsFilters,
} from '../domain/emailMessage';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

const UNREAD_LABEL = 'UNREAD';
const IMPORTANT_LABEL = 'IMPORTANT';

/** Derives the Cockpit category from a message's Gmail labels. */
function deriveCategorie(labels: string[]): EmailCategorie {
  if (labels.includes('SPAM')) return 'spam';
  if (labels.includes('CATEGORY_PROMOTIONS')) return 'newsletter';
  if (labels.includes('INBOX')) return 'inbox';
  return 'autre';
}

interface ParsedHeader {
  name: string | null;
  email: string | null;
}

function parseAddress(raw: string | undefined | null): ParsedHeader {
  if (!raw) return { name: null, email: null };
  const m = raw.match(/^\s*(?:"?([^"]+?)"?\s*)?<([^>]+)>\s*$/);
  if (m) return { name: m[1]?.trim() ?? null, email: m[2]!.toLowerCase() };
  const trimmed = raw.trim();
  if (trimmed.includes('@')) return { name: null, email: trimmed.toLowerCase() };
  return { name: trimmed, email: null };
}

function parseAddressList(raw: string | undefined | null): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => parseAddress(s).email)
    .filter((e): e is string => !!e);
}

function getHeader(
  headers: gmail_v1.Schema$MessagePartHeader[] | undefined,
  name: string,
): string | undefined {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? undefined;
}

function decodeBody(data: string | undefined | null): string | null {
  if (!data) return null;
  try {
    return Buffer.from(data, 'base64url').toString('utf-8');
  } catch {
    return null;
  }
}

/**
 * Pages through `users.messages.list` until `max` refs are reached (or no page is left).
 * The Gmail API caps maxResults at 500 per call, hence the loop.
 */
async function listAllMessageRefs(
  gmail: gmail_v1.Gmail,
  labelIds: string[],
  max: number,
): Promise<gmail_v1.Schema$Message[]> {
  const out: gmail_v1.Schema$Message[] = [];
  let pageToken: string | undefined;
  while (out.length < max) {
    const remaining = max - out.length;
    const resp = await gmail.users.messages.list({
      userId: 'me',
      labelIds,
      maxResults: Math.min(remaining, 500),
      pageToken,
    });
    const batch = resp.data.messages ?? [];
    out.push(...batch);
    pageToken = resp.data.nextPageToken ?? undefined;
    if (!pageToken || batch.length === 0) break;
  }
  return out;
}

function extractBody(
  payload: gmail_v1.Schema$MessagePart | undefined,
): { text: string | null; html: string | null; hasAttachments: boolean } {
  let text: string | null = null;
  let html: string | null = null;
  let hasAttachments = false;

  function walk(part: gmail_v1.Schema$MessagePart): void {
    if (part.filename && part.filename.length > 0 && part.body?.attachmentId) {
      hasAttachments = true;
    }
    const mime = (part.mimeType ?? '').toLowerCase();
    const data = part.body?.data ?? null;
    if (mime === 'text/plain' && text === null) text = decodeBody(data);
    else if (mime === 'text/html' && html === null) html = decodeBody(data);
    for (const sub of part.parts ?? []) walk(sub);
  }

  if (payload) walk(payload);
  if (!text && !html && payload?.body?.data) {
    const mime = (payload.mimeType ?? '').toLowerCase();
    if (mime === 'text/html') html = decodeBody(payload.body.data);
    else text = decodeBody(payload.body.data);
  }
  return { text, html, hasAttachments };
}

/**
 * Batch e-mail → idContact resolution. Prefetches every contact with one of
 * these e-mails (1 query instead of N), then returns a synchronous lookup
 * function. Used by syncAccount to remove the N+1.
 */
async function buildContactLookup(
  emails: ReadonlyArray<string | null>,
): Promise<(email: string | null) => number | null> {
  const unique = [...new Set(emails.filter((e): e is string => !!e))];
  if (unique.length === 0) return () => null;
  const contacts = await contactRepository.findByEmails(unique);
  const byEmail = new Map<string, number>();
  for (const c of contacts) {
    if (c.emailPrincipal) byEmail.set(c.emailPrincipal.toLowerCase(), c.idContact);
  }
  return (email: string | null) => {
    if (!email) return null;
    return byEmail.get(email.toLowerCase()) ?? null;
  };
}

interface SyncedMessage {
  externalId: string;
  externalThreadId: string;
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: Date | null;
  snippet: string | null;
  labels: string[];
  categorie: EmailCategorie;
  isUnread: boolean;
  isImportant: boolean;
  contactAssocie: number | null;
}

export const gmailInboxService = {
  /**
   * Syncs a Gmail account: fetches the latest INBOX + SPAM messages, derives
   * the category from the labels, auto-links contacts, and upserts threads +
   * messages.
   */
  async syncAccount(
    idAccount: number,
    actor: User,
    maxMessages = 50,
  ): Promise<{ synced: number }> {
    const account = await emailAccountRepository.findOwned(idAccount, actor.idUser);
    if (!account) throw new NotFoundError('Compte mail introuvable');
    if (account.provider !== 'gmail') {
      throw new ForbiddenError('Ce compte n\'est pas un compte Gmail.');
    }

    const auth = await getOAuth2ClientForAccount(idAccount);
    const gmail = google.gmail({ version: 'v1', auth });

    // Message refs: INBOX (includes Promotions) + SPAM. The Gmail API caps
    // results at 500 per call, so pages are followed with pageToken to honour
    // a larger maxMessages (useful for the initial sync).
    const [inboxRefs, spamRefs] = await Promise.all([
      listAllMessageRefs(gmail, ['INBOX'], maxMessages),
      listAllMessageRefs(gmail, ['SPAM'], Math.min(maxMessages, 60)),
    ]);

    const refs = [...inboxRefs, ...spamRefs];
    if (refs.length === 0) {
      await emailAccountRepository.touchSync(idAccount);
      return { synced: 0 };
    }

    // Fetch each message's metadata. No contact resolution yet: all the
    // addresses are collected first for a batch lookup at the end.
    type Pending = Omit<SyncedMessage, 'contactAssocie'>;
    const pending: Pending[] = [];
    for (const ref of refs) {
      if (!ref.id) continue;
      try {
        const msgResp = await gmail.users.messages.get({
          userId: 'me',
          id: ref.id,
          format: 'metadata',
          metadataHeaders: ['From', 'To', 'Cc', 'Subject', 'Date'],
        });
        const msg = msgResp.data;
        const headers = msg.payload?.headers ?? [];
        const from = parseAddress(getHeader(headers, 'From'));
        const labels = msg.labelIds ?? [];
        const internalDate = msg.internalDate ? Number(msg.internalDate) : null;
        const dateHeader = getHeader(headers, 'Date');
        pending.push({
          externalId: msg.id!,
          externalThreadId: msg.threadId!,
          fromEmail: from.email,
          fromName: from.name,
          toEmails: parseAddressList(getHeader(headers, 'To')),
          ccEmails: parseAddressList(getHeader(headers, 'Cc')),
          subject: getHeader(headers, 'Subject') ?? null,
          dateMessage: internalDate
            ? new Date(internalDate)
            : dateHeader
              ? new Date(dateHeader)
              : null,
          snippet: msg.snippet ?? null,
          labels,
          categorie: deriveCategorie(labels),
          isUnread: labels.includes(UNREAD_LABEL),
          isImportant: labels.includes(IMPORTANT_LABEL),
        });
      } catch (err) {
        logger.warn({ err, msgId: ref.id, idAccount }, 'Gmail message sync failed');
      }
    }

    // Batch contact resolution (1 query instead of N).
    const lookup = await buildContactLookup(pending.map((p) => p.fromEmail));
    const synced: SyncedMessage[] = pending.map((p) => ({
      ...p,
      contactAssocie: lookup(p.fromEmail),
    }));

    // Group by Gmail thread
    const byThread = new Map<string, SyncedMessage[]>();
    for (const m of synced) {
      const arr = byThread.get(m.externalThreadId) ?? [];
      arr.push(m);
      byThread.set(m.externalThreadId, arr);
    }

    // Upsert thread + messages
    for (const [externalThreadId, msgs] of byThread.entries()) {
      msgs.sort(
        (a, b) => (a.dateMessage?.getTime() ?? 0) - (b.dateMessage?.getTime() ?? 0),
      );
      const last = msgs[msgs.length - 1]!;
      const anyUnread = msgs.some((m) => m.isUnread);
      const anyImportant = msgs.some((m) => m.isImportant);
      const contactAssocie = msgs.find((m) => m.contactAssocie)?.contactAssocie ?? null;
      const allLabels = Array.from(new Set(msgs.flatMap((m) => m.labels)));

      const thread = await emailRepository.upsertThread({
        idAccount,
        externalId: externalThreadId,
        subject: last.subject,
        snippet: last.snippet,
        dateDernier: last.dateMessage,
        nbMessages: msgs.length,
        lu: !anyUnread,
        important: anyImportant,
        categorie: last.categorie,
        labels: allLabels,
        contactAssocie,
      });

      for (const m of msgs) {
        await emailRepository.upsertMessage({
          idThread: thread.idThread,
          idAccount,
          externalId: m.externalId,
          fromEmail: m.fromEmail,
          fromName: m.fromName,
          toEmails: m.toEmails,
          ccEmails: m.ccEmails,
          subject: m.subject,
          dateMessage: m.dateMessage,
          snippet: m.snippet,
          lu: !m.isUnread,
          categorie: m.categorie,
          labels: m.labels,
          hasAttachments: false,
          contactAssocie: m.contactAssocie,
        });
      }
    }

    await emailAccountRepository.touchSync(idAccount);
    return { synced: synced.length };
  },

  /** Syncs all of the user's active Gmail accounts. */
  async syncAll(actor: User, maxMessages = 50): Promise<{ synced: number }> {
    const accounts = await emailAccountRepository.listByUser(actor.idUser);
    let total = 0;
    for (const acc of accounts) {
      if (acc.provider !== 'gmail' || !acc.actif) continue;
      try {
        const r = await this.syncAccount(acc.idAccount, actor, maxMessages);
        total += r.synced;
      } catch (err) {
        logger.warn({ err, idAccount: acc.idAccount }, 'Gmail account sync failed');
      }
    }
    return { synced: total };
  },

  listThreads(
    userId: number,
    filters: ListThreadsFilters,
  ): Promise<PaginatedResult<EmailThreadWithAccount>> {
    return emailRepository.listThreads(userId, filters);
  },

  countUnreadByCategorie(
    userId: number,
    filters: { idAccount?: number; sphere?: string },
  ): Promise<Record<string, number>> {
    return emailRepository.countUnreadByCategorie(userId, filters);
  },

  async getThread(
    idThread: number,
    actor: User,
  ): Promise<{ thread: EmailThread; messages: EmailMessage[] }> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');
    const messages = await emailRepository.listMessagesForThread(idThread);
    return { thread, messages };
  },

  /** Loads a message body from Gmail on demand, then caches it. */
  async getMessageWithBody(idMessage: number, actor: User): Promise<EmailMessage> {
    const existing = await emailRepository.findMessageOwned(idMessage, actor.idUser);
    if (!existing) throw new NotFoundError('Message introuvable');
    if (existing.bodyText !== null || existing.bodyHtml !== null) return existing;

    const auth = await getOAuth2ClientForAccount(existing.idAccount);
    const gmail = google.gmail({ version: 'v1', auth });
    const resp = await gmail.users.messages.get({
      userId: 'me',
      id: existing.externalId,
      format: 'full',
    });

    const { text, html, hasAttachments } = extractBody(resp.data.payload);
    await emailRepository.setMessageBody(idMessage, text, html, hasAttachments);

    return {
      ...existing,
      bodyText: text,
      bodyHtml: html,
      hasAttachments,
    };
  },

  /** Marks a thread read/unread locally AND on Gmail (UNREAD label). */
  async setThreadRead(idThread: number, actor: User, lu: boolean): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');

    const auth = await getOAuth2ClientForAccount(thread.idAccount);
    const gmail = google.gmail({ version: 'v1', auth });
    await gmail.users.threads.modify({
      userId: 'me',
      id: thread.externalId,
      requestBody: lu
        ? { removeLabelIds: [UNREAD_LABEL] }
        : { addLabelIds: [UNREAD_LABEL] },
    });

    await emailRepository.setThreadRead(idThread, lu);
  },

  /** Moves the thread to the Gmail trash, then deletes it on the Cockpit side. */
  async trashThread(idThread: number, actor: User): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');

    const auth = await getOAuth2ClientForAccount(thread.idAccount);
    const gmail = google.gmail({ version: 'v1', auth });
    try {
      await gmail.users.threads.trash({ userId: 'me', id: thread.externalId });
    } catch (err) {
      logger.warn(
        { err, idThread, externalId: thread.externalId },
        'Gmail move-to-trash failed, deleting in Cockpit anyway',
      );
    }
    await emailRepository.deleteThread(idThread);
  },
};
