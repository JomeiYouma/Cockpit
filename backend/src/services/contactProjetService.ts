import type { Request } from 'express';
import { contactProjetRepository } from '../repositories/contactProjetRepository';
import { projetRepository } from '../repositories/projetRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  ContactProjet,
  ContactProjetWithContact,
  ContactProjetWithProjet,
  AttachContactProjetInput,
  UpdateContactProjetInput,
} from '../domain/contactProjet';
import type { User } from '../domain/user';

export const contactProjetService = {
  async listForProjet(projetId: number): Promise<ContactProjetWithContact[]> {
    const projet = await projetRepository.findById(projetId);
    if (!projet) throw new NotFoundError('Projet introuvable');
    return contactProjetRepository.listByProjet(projetId);
  },

  listForContact(contactId: number): Promise<ContactProjetWithProjet[]> {
    return contactProjetRepository.listByContact(contactId);
  },

  async attach(
    projetId: number,
    input: AttachContactProjetInput,
    actor: User,
    req: Request,
  ): Promise<ContactProjet> {
    const projet = await projetRepository.findById(projetId);
    if (!projet) throw new NotFoundError('Projet introuvable');

    const created = await contactProjetRepository.insert(projetId, input);
    await auditService.log({
      type: 'contact_projet.attach',
      entiteType: 'contact_projet',
      entiteId: created.idContactProjet,
      actorUserId: actor.idUser,
      payload: { projetId, input },
      req,
    });
    return created;
  },

  async update(
    linkId: number,
    patch: UpdateContactProjetInput,
    actor: User,
    req: Request,
  ): Promise<ContactProjet> {
    const before = await contactProjetRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien contact-projet introuvable');

    const updated = await contactProjetRepository.update(linkId, patch);
    if (!updated) throw new NotFoundError('Lien contact-projet introuvable');

    await auditService.log({
      type: 'contact_projet.update',
      entiteType: 'contact_projet',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async detach(linkId: number, actor: User, req: Request): Promise<void> {
    const before = await contactProjetRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien contact-projet introuvable');

    const ok = await contactProjetRepository.delete(linkId);
    if (!ok) throw new NotFoundError('Lien contact-projet introuvable');

    await auditService.log({
      type: 'contact_projet.detach',
      entiteType: 'contact_projet',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
