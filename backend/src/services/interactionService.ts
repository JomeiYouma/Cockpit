import type { Request } from 'express';
import { interactionRepository } from '../repositories/interactionRepository';
import { auditService } from './auditService';
import { schemaService } from './schemaService';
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
    const safeInput = {
      ...input,
      customData: await schemaService.sanitizeCustomData('interactions', input.customData),
    };
    const created = await interactionRepository.insert(safeInput);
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

    const safePatch: UpdateInteractionInput =
      'customData' in patch
        ? {
            ...patch,
            customData: {
              ...before.customData,
              ...(await schemaService.sanitizeCustomData('interactions', patch.customData)),
            },
          }
        : patch;
    const updated = await interactionRepository.update(id, safePatch);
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
