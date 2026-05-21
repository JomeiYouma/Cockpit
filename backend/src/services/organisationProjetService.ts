import type { Request } from 'express';
import { organisationProjetRepository } from '../repositories/organisationProjetRepository';
import { projetRepository } from '../repositories/projetRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  OrganisationProjet,
  OrganisationProjetWithOrganisation,
  OrganisationProjetWithProjet,
  AttachOrganisationProjetInput,
  UpdateOrganisationProjetInput,
} from '../domain/organisationProjet';
import type { User } from '../domain/user';

export const organisationProjetService = {
  async listForProjet(projetId: number): Promise<OrganisationProjetWithOrganisation[]> {
    const projet = await projetRepository.findById(projetId);
    if (!projet) throw new NotFoundError('Projet introuvable');
    return organisationProjetRepository.listByProjet(projetId);
  },

  listForOrganisation(orgId: number): Promise<OrganisationProjetWithProjet[]> {
    return organisationProjetRepository.listByOrganisation(orgId);
  },

  async attach(
    projetId: number,
    input: AttachOrganisationProjetInput,
    actor: User,
    req: Request,
  ): Promise<OrganisationProjet> {
    const projet = await projetRepository.findById(projetId);
    if (!projet) throw new NotFoundError('Projet introuvable');

    const created = await organisationProjetRepository.insert(projetId, input);
    await auditService.log({
      type: 'organisation_projet.attach',
      entiteType: 'organisation_projet',
      entiteId: created.idOrganisationProjet,
      actorUserId: actor.idUser,
      payload: { projetId, input },
      req,
    });
    return created;
  },

  async update(
    linkId: number,
    patch: UpdateOrganisationProjetInput,
    actor: User,
    req: Request,
  ): Promise<OrganisationProjet> {
    const before = await organisationProjetRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien organisation-projet introuvable');

    const updated = await organisationProjetRepository.update(linkId, patch);
    if (!updated) throw new NotFoundError('Lien organisation-projet introuvable');

    await auditService.log({
      type: 'organisation_projet.update',
      entiteType: 'organisation_projet',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async detach(linkId: number, actor: User, req: Request): Promise<void> {
    const before = await organisationProjetRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien organisation-projet introuvable');

    const ok = await organisationProjetRepository.delete(linkId);
    if (!ok) throw new NotFoundError('Lien organisation-projet introuvable');

    await auditService.log({
      type: 'organisation_projet.detach',
      entiteType: 'organisation_projet',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
