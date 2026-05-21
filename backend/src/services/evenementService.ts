import type { Request } from 'express';
import { evenementRepository } from '../repositories/evenementRepository';
import { auditService } from './auditService';
import { schemaService } from './schemaService';
import { NotFoundError } from '../lib/errors';
import type {
  Evenement,
  CreateEvenementInput,
  UpdateEvenementInput,
  ListEvenementsFilters,
} from '../domain/evenement';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const evenementService = {
  list(filters: ListEvenementsFilters): Promise<PaginatedResult<Evenement>> {
    return evenementRepository.list(filters);
  },

  getById(id: number): Promise<Evenement | null> {
    return evenementRepository.findById(id);
  },

  async create(input: CreateEvenementInput, actor: User, req: Request): Promise<Evenement> {
    const safeInput = {
      ...input,
      customData: await schemaService.sanitizeCustomData('evenements', input.customData),
    };
    const created = await evenementRepository.insert(safeInput);
    await auditService.log({
      type: 'evenement.create',
      entiteType: 'evenement',
      entiteId: created.idEvenement,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateEvenementInput,
    actor: User,
    req: Request,
  ): Promise<Evenement> {
    const before = await evenementRepository.findById(id);
    if (!before) throw new NotFoundError('Événement introuvable');

    const safePatch: UpdateEvenementInput =
      'customData' in patch
        ? {
            ...patch,
            customData: {
              ...before.customData,
              ...(await schemaService.sanitizeCustomData('evenements', patch.customData)),
            },
          }
        : patch;
    const updated = await evenementRepository.update(id, safePatch);
    if (!updated) throw new NotFoundError('Événement introuvable');

    await auditService.log({
      type: 'evenement.update',
      entiteType: 'evenement',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async delete(id: number, actor: User, req: Request): Promise<void> {
    const before = await evenementRepository.findById(id);
    if (!before) throw new NotFoundError('Événement introuvable');

    const ok = await evenementRepository.delete(id);
    if (!ok) throw new NotFoundError('Événement introuvable');

    await auditService.log({
      type: 'evenement.delete',
      entiteType: 'evenement',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
