import type { Request } from 'express';
import { tacheRepository } from '../repositories/tacheRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  Tache,
  CreateTacheInput,
  UpdateTacheInput,
  ListTachesFilters,
} from '../domain/tache';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const tacheService = {
  list(filters: ListTachesFilters): Promise<PaginatedResult<Tache>> {
    return tacheRepository.list(filters);
  },

  getById(id: number): Promise<Tache | null> {
    return tacheRepository.findById(id);
  },

  async create(input: CreateTacheInput, actor: User, req: Request): Promise<Tache> {
    const created = await tacheRepository.insert(input);
    await auditService.log({
      type: 'tache.create',
      entiteType: 'tache',
      entiteId: created.idTache,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateTacheInput,
    actor: User,
    req: Request,
  ): Promise<Tache> {
    const before = await tacheRepository.findById(id);
    if (!before) throw new NotFoundError('Tâche introuvable');

    // Si on passe à statut 'fait' ou 'annule' sans dateRealisation explicite,
    // on la set à now() automatiquement.
    const finalPatch: UpdateTacheInput = { ...patch };
    if (
      (patch.statutTache === 'fait' || patch.statutTache === 'annule') &&
      !patch.dateRealisation &&
      !before.dateRealisation
    ) {
      finalPatch.dateRealisation = new Date().toISOString();
    }

    const updated = await tacheRepository.update(id, finalPatch);
    if (!updated) throw new NotFoundError('Tâche introuvable');

    await auditService.log({
      type: 'tache.update',
      entiteType: 'tache',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch: finalPatch, before, after: updated },
      req,
    });
    return updated;
  },

  async delete(id: number, actor: User, req: Request): Promise<void> {
    const before = await tacheRepository.findById(id);
    if (!before) throw new NotFoundError('Tâche introuvable');

    const ok = await tacheRepository.delete(id);
    if (!ok) throw new NotFoundError('Tâche introuvable');

    await auditService.log({
      type: 'tache.delete',
      entiteType: 'tache',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
