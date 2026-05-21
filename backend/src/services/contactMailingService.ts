import type { Request } from 'express';
import { contactMailingRepository } from '../repositories/contactMailingRepository';
import { mailingSegmentRepository } from '../repositories/mailingSegmentRepository';
import { contactRepository } from '../repositories/contactRepository';
import { sendyClient } from '../lib/sendyClient';
import { auditService } from './auditService';
import { logger } from '../config/logger';
import { NotFoundError, ValidationError } from '../lib/errors';
import type {
  ContactMailing,
  CreateContactMailingInput,
  UpdateContactMailingInput,
  ListContactMailingFilters,
  SyncResult,
} from '../domain/contactMailing';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const contactMailingService = {
  list(filters: ListContactMailingFilters): Promise<PaginatedResult<ContactMailing>> {
    return contactMailingRepository.list(filters);
  },

  getById(id: number): Promise<ContactMailing | null> {
    return contactMailingRepository.findById(id);
  },

  async create(
    input: CreateContactMailingInput,
    actor: User,
    req: Request,
  ): Promise<ContactMailing> {
    const contact = await contactRepository.findById(input.contact);
    if (!contact) throw new NotFoundError('Contact introuvable');

    const segment = await mailingSegmentRepository.findById(input.segment);
    if (!segment) throw new NotFoundError('Segment introuvable');

    const emailUtilise = input.emailUtilise ?? contact.emailPrincipal;
    if (!emailUtilise) {
      throw new ValidationError(
        "emailUtilise non fourni et contact sans email_principal — impossible de souscrire",
      );
    }

    const created = await contactMailingRepository.insert(input, emailUtilise);
    await auditService.log({
      type: 'contact_mailing.create',
      entiteType: 'contact_mailing',
      entiteId: created.idContactMailing,
      actorUserId: actor.idUser,
      payload: { input, emailUtilise },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateContactMailingInput,
    actor: User,
    req: Request,
  ): Promise<ContactMailing> {
    const before = await contactMailingRepository.findById(id);
    if (!before) throw new NotFoundError('Abonnement introuvable');

    const updated = await contactMailingRepository.update(id, patch);
    if (!updated) throw new NotFoundError('Abonnement introuvable');

    await auditService.log({
      type: 'contact_mailing.update',
      entiteType: 'contact_mailing',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  /**
   * Désinscrit un abonnement : appelle Sendy /unsubscribe (best-effort) puis
   * passe la ligne en statut `desinscrit`. La ligne reste en DB pour l'audit
   * et permettre une éventuelle ré-inscription ultérieure.
   */
  async unsubscribe(id: number, actor: User, req: Request): Promise<ContactMailing> {
    const before = await contactMailingRepository.findById(id);
    if (!before) throw new NotFoundError('Abonnement introuvable');

    const segment = await mailingSegmentRepository.findById(before.segment);
    if (!segment) throw new NotFoundError('Segment introuvable');

    let sendyMessage = 'Sendy non appelé (déjà désinscrit)';
    if (before.statutSubscription !== 'desinscrit' && sendyClient.isConfigured()) {
      try {
        const result = await sendyClient.unsubscribe({
          email: before.emailUtilise,
          listId: segment.sendyListId,
        });
        sendyMessage = result.message;
      } catch (err) {
        logger.warn({ err, id }, 'Échec appel Sendy unsubscribe — désinscription locale quand même');
        sendyMessage = err instanceof Error ? err.message : 'Erreur Sendy inconnue';
      }
    }

    const updated = await contactMailingRepository.update(id, {
      statutSubscription: 'desinscrit',
      dateSync: new Date(),
      notes: sendyMessage,
    });
    if (!updated) throw new NotFoundError('Abonnement introuvable');

    await auditService.log({
      type: 'contact_mailing.unsubscribe',
      entiteType: 'contact_mailing',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { before, sendyMessage },
      req,
    });
    return updated;
  },

  /**
   * Synchronise toutes les souscriptions en attente vers Sendy.
   * Pour chaque ligne `a_synchroniser` : appelle Sendy /subscribe, puis met
   * à jour le statut (`synchronise` ou `erreur`) et journalise le résultat.
   * `actor` et `req` sont optionnels : non fournis quand le job cron déclenche.
   */
  async sync(actor?: User, req?: Request): Promise<SyncResult> {
    if (!sendyClient.isConfigured()) {
      throw new ValidationError(
        'Intégration Sendy non configurée (SENDY_API_URL ou SENDY_API_KEY manquant)',
      );
    }

    const pending = await contactMailingRepository.findByStatut('a_synchroniser');
    const result: SyncResult = { processed: pending.length, succeeded: 0, failed: 0, details: [] };

    for (const link of pending) {
      const segment = await mailingSegmentRepository.findById(link.segment);
      const contact = await contactRepository.findById(link.contact);

      if (!segment || !contact || !segment.actif || !contact.actif) {
        await contactMailingRepository.update(link.idContactMailing, {
          statutSubscription: 'erreur',
          dateSync: new Date(),
          notes: 'Segment ou contact inactif/introuvable',
        });
        result.failed++;
        result.details.push({
          idContactMailing: link.idContactMailing,
          email: link.emailUtilise,
          sendyListId: segment?.sendyListId ?? '',
          ok: false,
          message: 'segment ou contact inactif/introuvable',
        });
        continue;
      }

      try {
        const sendyResult = await sendyClient.subscribe({
          email: link.emailUtilise,
          name: contact.nomComplet,
          listId: segment.sendyListId,
        });
        await contactMailingRepository.update(link.idContactMailing, {
          statutSubscription: sendyResult.ok ? 'synchronise' : 'erreur',
          dateSync: new Date(),
          notes: sendyResult.message.slice(0, 1000),
        });
        if (sendyResult.ok) result.succeeded++;
        else result.failed++;
        result.details.push({
          idContactMailing: link.idContactMailing,
          email: link.emailUtilise,
          sendyListId: segment.sendyListId,
          ok: sendyResult.ok,
          message: sendyResult.message,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erreur Sendy inconnue';
        await contactMailingRepository.update(link.idContactMailing, {
          statutSubscription: 'erreur',
          dateSync: new Date(),
          notes: message.slice(0, 1000),
        });
        result.failed++;
        result.details.push({
          idContactMailing: link.idContactMailing,
          email: link.emailUtilise,
          sendyListId: segment.sendyListId,
          ok: false,
          message,
        });
      }
    }

    await auditService.log({
      type: 'mailing.sync',
      actorUserId: actor?.idUser,
      payload: {
        processed: result.processed,
        succeeded: result.succeeded,
        failed: result.failed,
        source: actor ? 'manual' : 'cron',
      },
      req,
    });

    return result;
  },
};
