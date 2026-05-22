import { google, type gmail_v1 } from 'googleapis';
import { getOAuth2ClientForUser } from '../lib/gmailClient';
import { emailRepository } from '../repositories/emailRepository';
import { contactRepository } from '../repositories/contactRepository';
import { NotFoundError } from '../lib/errors';
import { logger } from '../config/logger';
import type {
  EmailMessage,
  EmailThread,
  ListThreadsFilters,
} from '../domain/emailMessage';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

const INBOX_LABEL = 'INBOX';
const UNREAD_LABEL = 'UNREAD';
const IMPORTANT_LABEL = 'IMPORTANT';

interface ParsedHeader {
  name: string | null;
  email: string | null;
}

/**
 * Parse "Foo Bar <foo@example.com>" → { name: 'Foo Bar', email: 'foo@example.com' }.
 * Tolère "foo@example.com" seul.
 */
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

function getHeader(headers: gmail_v1.Schema$MessagePartHeader[] | undefined, name: string): string | undefined {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? undefined;
}

/** Décode base64url (Gmail body encoding) en UTF-8. */
function decodeBody(data: string | undefined | null): string | null {
  if (!data) return null;
  try {
    return Buffer.from(data, 'base64url').toString('utf-8');
  } catch {
    return null;
  }
}

/**
 * Walk récursif des `parts` d'un message pour extraire text/plain et text/html.
 * Préfère le premier text/plain et le premier text/html trouvés.
 */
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
  // Si le payload est lui-même text/plain ou text/html (pas multipart)
  if (!text && !html && payload?.body?.data) {
    const mime = (payload.mimeType ?? '').toLowerCase();
    if (mime === 'text/html') html = decodeBody(payload.body.data);
    else text = decodeBody(payload.body.data);
  }
  return { text, html, hasAttachments };
}

/** Résout un contact via email_principal/secondaire. Renvoie idContact ou null. */
async function resolveContactByEmail(email: string | null): Promise<number | null> {
  if (!email) return null;
  const c = await contactRepository.findByEmail(email);
  return c?.idContact ?? null;
}

export const gmailInboxService = {
  /**
   * Sync les N derniers messages de la INBOX du user. Pour chaque message :
   *  - upsert email_messages
   *  - upsert email_threads avec agrégation
   *  - auto-link contact via from email
   *
   * Stratégie simple (non-delta) : suffit pour un volume perso.
   */
  async syncRecent(actor: User, maxMessages = 50): Promise<{ synced: number }> {
    const auth = await getOAuth2ClientForUser(actor.idUser);
    const gmail = google.gmail({ version: 'v1', auth });

    // 1) Liste des messageIds récents
    const listResp = await gmail.users.messages.list({
      userId: 'me',
      labelIds: [INBOX_LABEL],
      maxResults: maxMessages,
    });

    const messageRefs = listResp.data.messages ?? [];
    if (messageRefs.length === 0) {
      return { synced: 0 };
    }

    // 2) Pour chaque, fetch metadata + headers
    const threadsAgg = new Map<
      string,
      {
        subject: string | null;
        snippet: string | null;
        dateDernier: Date | null;
        labels: Set<string>;
        anyUnread: boolean;
        important: boolean;
        contactAssocie: number | null;
        count: number;
      }
    >();

    let synced = 0;
    for (const ref of messageRefs) {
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
        const toEmails = parseAddressList(getHeader(headers, 'To'));
        const ccEmails = parseAddressList(getHeader(headers, 'Cc'));
        const subject = getHeader(headers, 'Subject') ?? null;
        const dateHeader = getHeader(headers, 'Date');
        const internalDate = msg.internalDate ? Number(msg.internalDate) : null;
        const dateMessage = internalDate
          ? new Date(internalDate)
          : dateHeader
            ? new Date(dateHeader)
            : null;
        const labels = msg.labelIds ?? [];
        const isUnread = labels.includes(UNREAD_LABEL);
        const isImportant = labels.includes(IMPORTANT_LABEL);

        const contactAssocie = await resolveContactByEmail(from.email);

        await emailRepository.upsertMessage({
          idMessage: msg.id!,
          idThread: msg.threadId!,
          idUser: actor.idUser,
          fromEmail: from.email,
          fromName: from.name,
          toEmails,
          ccEmails,
          subject,
          dateMessage,
          snippet: msg.snippet ?? null,
          lu: !isUnread,
          labels,
          bodyText: null,
          bodyHtml: null,
          hasAttachments: false, // déterminé au fetch détaillé
          contactAssocie,
        });

        // Aggrégation au niveau thread
        const tid = msg.threadId!;
        const agg = threadsAgg.get(tid) ?? {
          subject,
          snippet: msg.snippet ?? null,
          dateDernier: dateMessage,
          labels: new Set<string>(),
          anyUnread: false,
          important: false,
          contactAssocie: null as number | null,
          count: 0,
        };
        agg.count += 1;
        labels.forEach((l) => agg.labels.add(l));
        if (isUnread) agg.anyUnread = true;
        if (isImportant) agg.important = true;
        if (!agg.dateDernier || (dateMessage && dateMessage > agg.dateDernier)) {
          agg.dateDernier = dateMessage;
          agg.snippet = msg.snippet ?? agg.snippet;
          agg.subject = subject ?? agg.subject;
        }
        if (!agg.contactAssocie && contactAssocie) agg.contactAssocie = contactAssocie;
        threadsAgg.set(tid, agg);

        synced += 1;
      } catch (err) {
        logger.warn({ err, msgId: ref.id }, 'Échec sync message Gmail');
      }
    }

    // 3) Upsert threads (avec les compteurs locaux). Note : `count` ici est ce qu'on
    //    a synced, pas forcément nb_messages réels du thread Gmail. Pour MVP OK.
    for (const [tid, agg] of threadsAgg.entries()) {
      // Lit le count existant pour ne pas l'écraser avec une sous-estimation
      const existing = await emailRepository.findThreadById(tid, actor.idUser);
      const nbMessages = Math.max(existing?.nbMessages ?? 0, agg.count);
      await emailRepository.upsertThread({
        idThread: tid,
        idUser: actor.idUser,
        subject: agg.subject,
        snippet: agg.snippet,
        dateDernier: agg.dateDernier,
        nbMessages,
        lu: !agg.anyUnread,
        important: agg.important,
        labels: Array.from(agg.labels),
        contactAssocie: agg.contactAssocie,
      });
    }

    return { synced };
  },

  listThreads(
    userId: number,
    filters: ListThreadsFilters,
  ): Promise<PaginatedResult<EmailThread>> {
    return emailRepository.listThreads(userId, filters);
  },

  async getThread(
    idThread: string,
    actor: User,
  ): Promise<{ thread: EmailThread; messages: EmailMessage[] }> {
    const thread = await emailRepository.findThreadById(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');
    const messages = await emailRepository.listMessagesForThread(idThread, actor.idUser);
    return { thread, messages };
  },

  /**
   * Charge le corps d'un message (text + html) à la demande depuis Gmail
   * et le stocke en cache. Si déjà en cache, renvoie directement.
   */
  async getMessageWithBody(idMessage: string, actor: User): Promise<EmailMessage> {
    const existing = await emailRepository.findMessageById(idMessage, actor.idUser);
    if (!existing) throw new NotFoundError('Message introuvable');
    if (existing.bodyText !== null || existing.bodyHtml !== null) return existing;

    const auth = await getOAuth2ClientForUser(actor.idUser);
    const gmail = google.gmail({ version: 'v1', auth });
    const resp = await gmail.users.messages.get({
      userId: 'me',
      id: idMessage,
      format: 'full',
    });

    const { text, html, hasAttachments } = extractBody(resp.data.payload);
    await emailRepository.setMessageBody(idMessage, actor.idUser, text, html);

    // Refresh hasAttachments si on l'a découvert maintenant
    if (hasAttachments && !existing.hasAttachments) {
      await emailRepository.upsertMessage({
        ...existing,
        bodyText: text,
        bodyHtml: html,
        hasAttachments: true,
      });
    }

    return {
      ...existing,
      bodyText: text,
      bodyHtml: html,
      hasAttachments: existing.hasAttachments || hasAttachments,
    };
  },

  /**
   * Marque un thread (ou un message individuel) comme lu/non lu localement ET sur Gmail
   * (en ajoutant/retirant le label UNREAD).
   */
  async setThreadRead(idThread: string, actor: User, lu: boolean): Promise<void> {
    const thread = await emailRepository.findThreadById(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');

    const auth = await getOAuth2ClientForUser(actor.idUser);
    const gmail = google.gmail({ version: 'v1', auth });
    await gmail.users.threads.modify({
      userId: 'me',
      id: idThread,
      requestBody: lu
        ? { removeLabelIds: [UNREAD_LABEL] }
        : { addLabelIds: [UNREAD_LABEL] },
    });

    await emailRepository.setThreadRead(idThread, actor.idUser, lu);
  },
};
