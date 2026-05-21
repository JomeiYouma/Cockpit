import type { Request } from 'express';
import { interactionRepository } from '../repositories/interactionRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  Interaction,
  CreateInteractionInput,
  UpdateInteractionInput,
  ListInteractionsFilters,
} from '../domain/interaction';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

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
    return created;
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
    return updated;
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
