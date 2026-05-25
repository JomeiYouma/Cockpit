import type { Request } from 'express';
import { interactionRepository } from '../repositories/interactionRepository';
import { auditService } from './auditService';
import { logger } from '../config/logger';
import { NotFoundError } from '../lib/errors';
import { applyInteractionAutoEffects } from './interactionAutoLinkService';
import type {
  Interaction,
  CreateInteractionInput,
  UpdateInteractionInput,
  ListInteractionsFilters,
} from '../domain/interaction';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

/**
 * Effets de bord post-persist (lien contact/org, jonctions projet, tâche de
 * suivi). On les exécute en best-effort : une interaction reste créée même si
 * les effets échouent (ex: contrainte FK), pour ne pas faire perdre la saisie
 * à l'utilisateur. Erreurs loggées + audit.
 */
async function runAutoEffects(
  interactionId: number,
  actorId: number | undefined,
  req: Request,
): Promise<void> {
  try {
    const effects = await applyInteractionAutoEffects(interactionId);
    if (effects.tacheCreated !== null) {
      await auditService.log({
        type: 'tache.create',
        entiteType: 'tache',
        entiteId: effects.tacheCreated,
        actorUserId: actorId,
        payload: { source: 'interaction:auto', interactionSource: interactionId },
        req,
      });
    }
  } catch (err) {
    logger.warn(
      { err, idInteraction: interactionId },
      "Échec runAutoEffects interaction — sera repris par le job cron",
    );
  }
}

export const interactionService = {
  list(filters: ListInteractionsFilters): Promise<PaginatedResult<Interaction>> {
    return interactionRepository.list(filters);
  },

  getById(id: number): Promise<Interaction | null> {
    return interactionRepository.findById(id);
  },

  async create(input: CreateInteractionInput, actor: User, req: Request): Promise<Interaction> {
    const created = await interactionRepository.insert(input);
    await auditService.log({
      type: 'interaction.create',
      entiteType: 'interaction',
      entiteId: created.idInteraction,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    await runAutoEffects(created.idInteraction, actor.idUser, req);
    return (await interactionRepository.findById(created.idInteraction)) ?? created;
  },

  async update(
    id: number,
    patch: UpdateInteractionInput,
    actor: User,
    req: Request,
  ): Promise<Interaction> {
    const before = await interactionRepository.findById(id);
    if (!before) throw new NotFoundError('Interaction introuvable');

    const updated = await interactionRepository.update(id, patch);
    if (!updated) throw new NotFoundError('Interaction introuvable');

    await auditService.log({
      type: 'interaction.update',
      entiteType: 'interaction',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    await runAutoEffects(id, actor.idUser, req);
    return (await interactionRepository.findById(id)) ?? updated;
  },

  async delete(id: number, actor: User, req: Request): Promise<void> {
    const before = await interactionRepository.findById(id);
    if (!before) throw new NotFoundError('Interaction introuvable');

    const ok = await interactionRepository.delete(id);
    if (!ok) throw new NotFoundError('Interaction introuvable');

    await auditService.log({
      type: 'interaction.delete',
      entiteType: 'interaction',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
