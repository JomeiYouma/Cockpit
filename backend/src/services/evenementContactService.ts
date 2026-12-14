import type { Request } from 'express';
import { evenementContactRepository } from '../repositories/evenementContactRepository';
import { evenementRepository } from '../repositories/evenementRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  EvenementContact,
  EvenementContactWithContact,
  EvenementContactWithEvenement,
  AttachEvenementContactInput,
  UpdateEvenementContactInput,
} from '../domain/evenementContact';
import type { User } from '../domain/user';

export const evenementContactService = {
  async listForEvenement(evenementId: number): Promise<EvenementContactWithContact[]> {
    const evenement = await evenementRepository.findById(evenementId);
    if (!evenement) throw new NotFoundError('Événement introuvable');
    return evenementContactRepository.listByEvenement(evenementId);
  },

  listForContact(contactId: number): Promise<EvenementContactWithEvenement[]> {
    return evenementContactRepository.listByContact(contactId);
  },

  async attach(
    evenementId: number,
    input: AttachEvenementContactInput,
    actor: User,
    req: Request,
  ): Promise<EvenementContact> {
    const evenement = await evenementRepository.findById(evenementId);
    if (!evenement) throw new NotFoundError('Événement introuvable');

    const created = await evenementContactRepository.insert(evenementId, input);
    // Keep the denormalised counter up to date (idempotent recount).
    await evenementRepository.recountContactsGeneres(evenementId);
    await auditService.log({
      type: 'evenement_contact.attach',
      entiteType: 'evenement_contact',
      entiteId: created.idEvenementContact,
      actorUserId: actor.idUser,
      payload: { evenementId, input },
      req,
    });
    return created;
  },

  async update(
    linkId: number,
    patch: UpdateEvenementContactInput,
    actor: User,
    req: Request,
  ): Promise<EvenementContact> {
    const before = await evenementContactRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien événement-contact introuvable');

    const updated = await evenementContactRepository.update(linkId, patch);
    if (!updated) throw new NotFoundError('Lien événement-contact introuvable');

    await auditService.log({
      type: 'evenement_contact.update',
      entiteType: 'evenement_contact',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async detach(linkId: number, actor: User, req: Request): Promise<void> {
    const before = await evenementContactRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien événement-contact introuvable');

    const ok = await evenementContactRepository.delete(linkId);
    if (!ok) throw new NotFoundError('Lien événement-contact introuvable');

    // Keep the denormalised counter up to date.
    await evenementRepository.recountContactsGeneres(before.evenement);

    await auditService.log({
      type: 'evenement_contact.detach',
      entiteType: 'evenement_contact',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
