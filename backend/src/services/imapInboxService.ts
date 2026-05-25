import { simpleParser } from 'mailparser';
import { makeImapClient } from '../lib/imapClient';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { emailRepository } from '../repositories/emailRepository';
import { contactRepository } from '../repositories/contactRepository';
import { NotFoundError, ForbiddenError, ValidationError } from '../lib/errors';
import { logger } from '../config/logger';
import type { EmailCategorie } from '../domain/emailAccount';
import type { User } from '../domain/user';

/**
 * Lookup batch email→idContact. Préfetche tous les contacts ayant l'un de
 * ces emails (1 requête) puis renvoie une fonction synchrone — évite le N+1
 * du sync IMAP qui boucle sur centaines de messages.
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

/**
 * Helper commun pour les opérations IMAP par-thread (lu/non lu, corbeille).
 * Charge les messages, les regroupe par dossier IMAP (externalId =
 * `${folder}:${uid}`), ouvre une connexion, et applique `op` une fois par
 * dossier avec le range d'UID concerné. Log un warning sans propager si
 * l'IMAP échoue — l'opération côté DB doit pouvoir se poursuivre.
 */
async function forEachThreadFolderLock(
  idThread: number,
  idAccount: number,
  op: (
    client: ReturnType<typeof makeImapClient>,
    folder: string,
    range: string,
  ) => Promise<void>,
  warnMessage: string,
): Promise<void> {
  const creds = await emailAccountRepository.getImapCredentials(idAccount);
  const messages = await emailRepository.listMessagesForThread(idThread);
  if (!creds || messages.length === 0) return;

  const byFolder = new Map<string, string[]>();
  for (const m of messages) {
    const idx = m.externalId.lastIndexOf(':');
    if (idx < 0) continue;
    const folder = m.externalId.slice(0, idx);
    const uid = m.externalId.slice(idx + 1);
    const arr = byFolder.get(folder) ?? [];
    arr.push(uid);
    byFolder.set(folder, arr);
  }

  const client = makeImapClient(creds);
  try {
    await client.connect();
    for (const [folder, uids] of byFolder.entries()) {
      const lock = await client.getMailboxLock(folder);
      try {
        await op(client, folder, uids.join(','));
      } finally {
        lock.release();
      }
    }
  } catch (err) {
    logger.warn({ err, idThread }, warnMessage);
  } finally {
    try {
      await client.logout();
    } catch {
      /* ignore */
    }
  }
}

interface FetchedMessage {
  externalId: string; // `${folder}:${uid}`
  threadKey: string; // clé de regroupement en thread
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

/** Normalise un Message-ID (retire les chevrons, casse). */
function normalizeMsgId(s: string): string {
  return s.replace(/[<>]/g, '').trim().toLowerCase();
}

/**
 * Clé de thread d'un message : la racine de sa chaîne de réponses
 * (References[0]), sinon le message auquel il répond, sinon son propre
 * Message-ID. Permet de regrouper une conversation IMAP.
 */
function computeThreadKey(
  parsed: { references?: string | string[]; inReplyTo?: string; messageId?: string },
  fallback: string,
): string {
  const refs = parsed.references;
  const refArr = Array.isArray(refs) ? refs : typeof refs === 'string' ? [refs] : [];
  if (refArr.length > 0 && refArr[0]) return normalizeMsgId(refArr[0]);
  if (parsed.inReplyTo) return normalizeMsgId(parsed.inReplyTo);
  if (parsed.messageId) return normalizeMsgId(parsed.messageId);
  return fallback;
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

      // 1) Récupère tous les messages de tous les dossiers.
      const allFetched: FetchedMessage[] = [];
      for (const folder of folders) {
        const fetched = await this.fetchFolder(client, folder.path, folder.spam, folder.max);
        allFetched.push(...fetched);
      }

      // 2) Batch lookup contacts — 1 requête au lieu de N (cf. doc helper).
      const lookup = await buildContactLookup(allFetched.map((m) => m.fromEmail));

      // 3) Regroupe par threadKey (References / In-Reply-To / Message-ID).
      const byThread = new Map<string, FetchedMessage[]>();
      for (const m of allFetched) {
        const arr = byThread.get(m.threadKey) ?? [];
        arr.push(m);
        byThread.set(m.threadKey, arr);
      }

      // 4) Upsert thread + messages.
      for (const [threadKey, msgs] of byThread.entries()) {
        msgs.sort(
          (a, b) => (a.dateMessage?.getTime() ?? 0) - (b.dateMessage?.getTime() ?? 0),
        );
        const last = msgs[msgs.length - 1]!;
        const anyUnread = msgs.some((m) => m.isUnread);
        // Premier contact résolu trouvé dans la conversation = associé au thread.
        let contactAssocie: number | null = null;
        for (const m of msgs) {
          contactAssocie = lookup(m.fromEmail);
          if (contactAssocie) break;
        }

        const thread = await emailRepository.upsertThread({
          idAccount,
          externalId: threadKey,
          subject: last.subject,
          snippet: last.snippet,
          dateDernier: last.dateMessage,
          nbMessages: msgs.length,
          lu: !anyUnread,
          important: false,
          categorie: last.categorie,
          labels: [],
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
            labels: [],
            hasAttachments: m.hasAttachments,
            contactAssocie: lookup(m.fromEmail),
          });
          totalSynced += 1;
        }
      }

      // Le corps est déjà parsé pendant le fetch : on le persiste en une passe.
      await this.persistBodies(idAccount, allFetched);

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

          const externalId = `${folderPath}:${msg.uid}`;
          out.push({
            externalId,
            threadKey: computeThreadKey(parsed, externalId),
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
   * sur chaque message du thread (externalId message = `${folder}:${uid}`),
   * puis met à jour le cache local.
   */
  async setThreadRead(idThread: number, actor: User, lu: boolean): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');

    await forEachThreadFolderLock(idThread, thread.idAccount, async (client, _folder, range) => {
      if (lu) {
        await client.messageFlagsAdd(range, ['\\Seen'], { uid: true });
      } else {
        await client.messageFlagsRemove(range, ['\\Seen'], { uid: true });
      }
    }, 'Échec maj flag \\Seen IMAP');

    await emailRepository.setThreadRead(idThread, lu);
  },

  /**
   * Déplace tous les messages du thread vers la corbeille IMAP du compte, puis
   * supprime le thread côté Cockpit. Détecte la mailbox SPECIAL-USE \Trash ;
   * en fallback, expunge (suppression dure via messageDelete qui fait flag +
   * expunge en un coup côté ImapFlow).
   */
  async trashThread(idThread: number, actor: User): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');

    await forEachThreadFolderLock(
      idThread,
      thread.idAccount,
      async (client, folder, range) => {
        // Cherche la mailbox SPECIAL-USE \Trash (RFC 6154) à chaque appel —
        // négligeable côté coût, la connexion est déjà ouverte.
        let trashPath: string | null = null;
        for (const box of await client.list()) {
          if (box.specialUse === '\\Trash') {
            trashPath = box.path;
            break;
          }
        }
        if (trashPath && trashPath !== folder) {
          await client.messageMove(range, trashPath, { uid: true });
        } else {
          // Pas de Trash dédiée (ou déjà dans Trash) → suppression dure.
          await client.messageDelete(range, { uid: true });
        }
      },
      'Échec déplacement vers la corbeille IMAP, suppression Cockpit quand même',
    );

    await emailRepository.deleteThread(idThread);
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
