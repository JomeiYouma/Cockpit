import { simpleParser } from 'mailparser';
import { makeImapClient } from '../lib/imapClient';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { emailRepository } from '../repositories/emailRepository';
import { contactRepository } from '../repositories/contactRepository';
import { NotFoundError, ForbiddenError, ValidationError } from '../lib/errors';
import { logger } from '../config/logger';
import type { EmailCategorie } from '../domain/emailAccount';
import type { User } from '../domain/user';

async function resolveContactByEmail(email: string | null): Promise<number | null> {
  if (!email) return null;
  const c = await contactRepository.findByEmail(email);
  return c?.idContact ?? null;
}

interface FetchedMessage {
  externalId: string; // `${folder}:${uid}`
  fromEmail: string | null;
  fromName: string | null;
  toEmails: string[];
  ccEmails: string[];
  subject: string | null;
  dateMessage: Date | null;
  snippet: string | null;
  bodyText: string | null;
  bodyHtml: string | null;
  hasAttachments: boolean;
  isUnread: boolean;
  categorie: EmailCategorie;
}

/** Construit un aperçu court depuis le texte du mail. */
function makeSnippet(text: string | null, html: string | null): string | null {
  const src = text ?? (html ? html.replace(/<[^>]+>/g, ' ') : null);
  if (!src) return null;
  return src.replace(/\s+/g, ' ').trim().slice(0, 200);
}

export const imapInboxService = {
  /**
   * Synchronise un compte IMAP : récupère les derniers messages de INBOX et du
   * dossier Junk/Spam, parse le MIME, dérive la catégorie, auto-lie aux contacts.
   * Modèle simplifié : 1 message = 1 thread (pas de threading IMAP).
   */
  async syncAccount(
    idAccount: number,
    actor: User,
    maxMessages = 50,
  ): Promise<{ synced: number }> {
    const account = await emailAccountRepository.findOwned(idAccount, actor.idUser);
    if (!account) throw new NotFoundError('Compte mail introuvable');
    if (account.provider !== 'imap') {
      throw new ForbiddenError('Ce compte n\'est pas un compte IMAP.');
    }
    const creds = await emailAccountRepository.getImapCredentials(idAccount);
    if (!creds) throw new ValidationError('Identifiants IMAP manquants pour ce compte.');

    const client = makeImapClient(creds);
    let totalSynced = 0;

    try {
      await client.connect();

      // Trouve le dossier Junk via specialUse, sinon noms courants.
      let junkPath: string | null = null;
      try {
        for await (const mb of await client.list()) {
          if (mb.specialUse === '\\Junk') {
            junkPath = mb.path;
            break;
          }
        }
      } catch {
        /* list non supporté — on ignore le spam */
      }

      const folders: { path: string; spam: boolean; max: number }[] = [
        { path: 'INBOX', spam: false, max: maxMessages },
      ];
      if (junkPath) folders.push({ path: junkPath, spam: true, max: 15 });

      for (const folder of folders) {
        const fetched = await this.fetchFolder(client, folder.path, folder.spam, folder.max);
        for (const m of fetched) {
          const contactAssocie = await resolveContactByEmail(m.fromEmail);
          // 1 message = 1 thread
          const thread = await emailRepository.upsertThread({
            idAccount,
            externalId: m.externalId,
            subject: m.subject,
            snippet: m.snippet,
            dateDernier: m.dateMessage,
            nbMessages: 1,
            lu: !m.isUnread,
            important: false,
            categorie: m.categorie,
            labels: [],
            contactAssocie,
          });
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
            labels: [],
            hasAttachments: m.hasAttachments,
            contactAssocie,
          });
          totalSynced += 1;
        }
        // Le corps est déjà parsé pendant le fetch : on le persiste en une passe.
        await this.persistBodies(idAccount, fetched);
      }

      await emailAccountRepository.touchSync(idAccount);
    } catch (err) {
      logger.warn({ err, idAccount }, 'Échec sync compte IMAP');
      throw err;
    } finally {
      try {
        await client.logout();
      } catch {
        /* ignore */
      }
    }

    return { synced: totalSynced };
  },

  /** Récupère et parse les derniers messages d'un dossier IMAP. */
  async fetchFolder(
    client: ReturnType<typeof makeImapClient>,
    folderPath: string,
    isSpam: boolean,
    max: number,
  ): Promise<FetchedMessage[]> {
    const out: FetchedMessage[] = [];
    const lock = await client.getMailboxLock(folderPath);
    try {
      const mailbox = client.mailbox;
      const total = typeof mailbox === 'object' && mailbox ? mailbox.exists : 0;
      if (!total || total === 0) return out;

      const start = Math.max(1, total - max + 1);
      for await (const msg of client.fetch(
        `${start}:*`,
        { uid: true, envelope: true, flags: true, source: true },
      )) {
        try {
          const parsed = await simpleParser(msg.source as Buffer);
          const env = msg.envelope;
          const fromAddr = env?.from?.[0];
          const text = parsed.text ?? null;
          const html = typeof parsed.html === 'string' ? parsed.html : null;
          const hasUnsubscribe = parsed.headers.has('list-unsubscribe');
          const flags = msg.flags ?? new Set<string>();

          const categorie: EmailCategorie = isSpam
            ? 'spam'
            : hasUnsubscribe
              ? 'newsletter'
              : 'inbox';

          out.push({
            externalId: `${folderPath}:${msg.uid}`,
            fromEmail: fromAddr?.address?.toLowerCase() ?? null,
            fromName: fromAddr?.name ?? null,
            toEmails: (env?.to ?? [])
              .map((a) => a.address?.toLowerCase())
              .filter((x): x is string => !!x),
            ccEmails: (env?.cc ?? [])
              .map((a) => a.address?.toLowerCase())
              .filter((x): x is string => !!x),
            subject: env?.subject ?? null,
            dateMessage: env?.date ?? parsed.date ?? null,
            snippet: makeSnippet(text, html),
            bodyText: text,
            bodyHtml: html,
            hasAttachments: (parsed.attachments?.length ?? 0) > 0,
            isUnread: !flags.has('\\Seen'),
            categorie,
          });
        } catch (err) {
          logger.warn({ err, uid: msg.uid, folderPath }, 'Échec parsing message IMAP');
        }
      }
    } finally {
      lock.release();
    }
    return out;
  },

  /**
   * Marque un thread IMAP lu/non lu : pose/retire le flag \Seen côté serveur
   * (externalId = `${folder}:${uid}`) puis met à jour le cache local.
   */
  async setThreadRead(idThread: number, actor: User, lu: boolean): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');

    const creds = await emailAccountRepository.getImapCredentials(thread.idAccount);
    if (creds) {
      const idx = thread.externalId.lastIndexOf(':');
      const folder = thread.externalId.slice(0, idx);
      const uid = thread.externalId.slice(idx + 1);
      const client = makeImapClient(creds);
      try {
        await client.connect();
        const lock = await client.getMailboxLock(folder);
        try {
          if (lu) {
            await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true });
          } else {
            await client.messageFlagsRemove(uid, ['\\Seen'], { uid: true });
          }
        } finally {
          lock.release();
        }
      } catch (err) {
        logger.warn({ err, idThread }, 'Échec maj flag \\Seen IMAP');
      } finally {
        try {
          await client.logout();
        } catch {
          /* ignore */
        }
      }
    }

    await emailRepository.setThreadRead(idThread, lu);
  },

  /** Stocke les corps déjà parsés des messages d'un compte. */
  async persistBodies(idAccount: number, fetched: FetchedMessage[]): Promise<void> {
    for (const m of fetched) {
      if (!m.bodyText && !m.bodyHtml) continue;
      const msg = await emailRepository.findMessageByExternal(idAccount, m.externalId);
      if (msg) {
        await emailRepository.setMessageBody(
          msg.idMessage,
          m.bodyText,
          m.bodyHtml,
          m.hasAttachments,
        );
      }
    }
  },
};
