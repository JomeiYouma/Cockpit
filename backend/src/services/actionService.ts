import type { Request } from 'express';
import { actionRepository } from '../repositories/actionRepository';
import { auditService } from './auditService';
import { schemaService } from './schemaService';
import { NotFoundError } from '../lib/errors';
import type {
  Action,
  CreateActionInput,
  UpdateActionInput,
  ListActionsFilters,
} from '../domain/action';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const actionService = {
  list(filters: ListActionsFilters): Promise<PaginatedResult<Action>> {
    return actionRepository.list(filters);
  },

  getById(id: number): Promise<Action | null> {
    return actionRepository.findById(id);
  },

  async create(input: CreateActionInput, actor: User, req: Request): Promise<Action> {
    const safeInput = {
      ...input,
      customData: await schemaService.sanitizeCustomData('actions', input.customData),
    };
    const created = await actionRepository.insert(safeInput);
    await auditService.log({
      type: 'action.create',
      entiteType: 'action',
      entiteId: created.idAction,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateActionInput,
    actor: User,
    req: Request,
  ): Promise<Action> {
    const before = await actionRepository.findById(id);
    if (!before) throw new NotFoundError('Action introuvable');

    // Si on passe à statut 'fait' ou 'annule' sans dateRealisation explicite,
    // on la set à now() automatiquement.
    const finalPatch: UpdateActionInput = { ...patch };
    if (
      (patch.statutAction === 'fait' || patch.statutAction === 'annule') &&
      !patch.dateRealisation &&
      !before.dateRealisation
    ) {
      finalPatch.dateRealisation = new Date().toISOString();
    }
    if ('customData' in patch) {
      finalPatch.customData = {
        ...before.customData,
        ...(await schemaService.sanitizeCustomData('actions', patch.customData)),
      };
    }

    const updated = await actionRepository.update(id, finalPatch);
    if (!updated) throw new NotFoundError('Action introuvable');

    await auditService.log({
      type: 'action.update',
      entiteType: 'action',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch: finalPatch, before, after: updated },
      req,
    });
    return updated;
  },

  async delete(id: number, actor: User, req: Request): Promise<void> {
    const before = await actionRepository.findById(id);
    if (!before) throw new NotFoundError('Action introuvable');

    const ok = await actionRepository.delete(id);
    if (!ok) throw new NotFoundError('Action introuvable');

    await auditService.log({
      type: 'action.delete',
      entiteType: 'action',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
