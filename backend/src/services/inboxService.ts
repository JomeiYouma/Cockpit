import { gmailInboxService } from './gmailInboxService';
import { imapInboxService } from './imapInboxService';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { emailRepository } from '../repositories/emailRepository';
import { NotFoundError } from '../lib/errors';
import { logger } from '../config/logger';
import type {
  EmailMessage,
  EmailThread,
  EmailThreadWithAccount,
  ListThreadsFilters,
} from '../domain/emailMessage';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

/**
 * Orchestrateur d'inbox : présente une API unifiée au-dessus des deux moteurs
 * de synchronisation (Gmail API et IMAP), et délègue selon le provider du compte.
 */
export const inboxService = {
  /** Sync un compte (dispatch gmail/imap selon le provider). */
  async syncAccount(
    idAccount: number,
    actor: User,
    maxMessages = 50,
  ): Promise<{ synced: number }> {
    const account = await emailAccountRepository.findOwned(idAccount, actor.idUser);
    if (!account) throw new NotFoundError('Compte mail introuvable');
    return account.provider === 'imap'
      ? imapInboxService.syncAccount(idAccount, actor, maxMessages)
      : gmailInboxService.syncAccount(idAccount, actor, maxMessages);
  },

  /** Sync tous les comptes actifs du user, quel que soit le provider. */
  async syncAll(actor: User, maxMessages = 50): Promise<{ synced: number }> {
    const accounts = await emailAccountRepository.listByUser(actor.idUser);
    let synced = 0;
    for (const acc of accounts) {
      if (!acc.actif) continue;
      try {
        const r =
          acc.provider === 'imap'
            ? await imapInboxService.syncAccount(acc.idAccount, actor, maxMessages)
            : await gmailInboxService.syncAccount(acc.idAccount, actor, maxMessages);
        synced += r.synced;
      } catch (err) {
        logger.warn({ err, idAccount: acc.idAccount }, 'Échec sync compte mail');
      }
    }
    return { synced };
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

  /**
   * Renvoie un message avec son corps. IMAP : le corps est déjà en cache
   * (stocké au sync). Gmail : chargé à la demande via l'API.
   */
  async getMessageWithBody(idMessage: number, actor: User): Promise<EmailMessage> {
    const msg = await emailRepository.findMessageOwned(idMessage, actor.idUser);
    if (!msg) throw new NotFoundError('Message introuvable');
    if (msg.bodyText !== null || msg.bodyHtml !== null) return msg;

    const account = await emailAccountRepository.findById(msg.idAccount);
    if (account?.provider === 'gmail') {
      return gmailInboxService.getMessageWithBody(idMessage, actor);
    }
    return msg;
  },

  /** Marque un thread lu/non lu (dispatch gmail/imap). */
  async setThreadRead(idThread: number, actor: User, lu: boolean): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');
    const account = await emailAccountRepository.findById(thread.idAccount);
    if (account?.provider === 'imap') {
      await imapInboxService.setThreadRead(idThread, actor, lu);
    } else {
      await gmailInboxService.setThreadRead(idThread, actor, lu);
    }
  },

  /** Met le thread à la corbeille (côté fournisseur + Cockpit). */
  async trashThread(idThread: number, actor: User): Promise<void> {
    const thread = await emailRepository.findThreadOwned(idThread, actor.idUser);
    if (!thread) throw new NotFoundError('Thread introuvable');
    const account = await emailAccountRepository.findById(thread.idAccount);
    if (account?.provider === 'imap') {
      await imapInboxService.trashThread(idThread, actor);
    } else {
      await gmailInboxService.trashThread(idThread, actor);
    }
  },
};
