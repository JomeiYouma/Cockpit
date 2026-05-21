import type { Request } from 'express';
import { evenementEquipeRepository } from '../repositories/evenementEquipeRepository';
import { evenementRepository } from '../repositories/evenementRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  EvenementEquipe,
  EvenementEquipeWithUser,
} from '../domain/evenementEquipe';
import type { User } from '../domain/user';

export const evenementEquipeService = {
  async listForEvenement(evenementId: number): Promise<EvenementEquipeWithUser[]> {
    const evenement = await evenementRepository.findById(evenementId);
    if (!evenement) throw new NotFoundError('Événement introuvable');
    return evenementEquipeRepository.listByEvenement(evenementId);
  },

  async attach(
    evenementId: number,
    userInterneId: number,
    actor: User,
    req: Request,
  ): Promise<EvenementEquipe> {
    const evenement = await evenementRepository.findById(evenementId);
    if (!evenement) throw new NotFoundError('Événement introuvable');

    const created = await evenementEquipeRepository.insert(evenementId, userInterneId);
    await auditService.log({
      type: 'evenement_equipe.attach',
      entiteType: 'evenement_equipe',
      entiteId: created.idEvenementEquipe,
      actorUserId: actor.idUser,
      payload: { evenementId, userInterneId },
      req,
    });
    return created;
  },

  async detach(linkId: number, actor: User, req: Request): Promise<void> {
    const before = await evenementEquipeRepository.findById(linkId);
    if (!before) throw new NotFoundError('Lien équipe introuvable');

    const ok = await evenementEquipeRepository.delete(linkId);
    if (!ok) throw new NotFoundError('Lien équipe introuvable');

    await auditService.log({
      type: 'evenement_equipe.detach',
      entiteType: 'evenement_equipe',
      entiteId: linkId,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
