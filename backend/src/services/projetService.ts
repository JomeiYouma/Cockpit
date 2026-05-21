import type { Request } from 'express';
import { projetRepository } from '../repositories/projetRepository';
import { auditService } from './auditService';
import { schemaService } from './schemaService';
import { NotFoundError } from '../lib/errors';
import type {
  Projet,
  CreateProjetInput,
  UpdateProjetInput,
  ListProjetsFilters,
} from '../domain/projet';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const projetService = {
  list(filters: ListProjetsFilters): Promise<PaginatedResult<Projet>> {
    return projetRepository.list(filters);
  },

  getById(id: number): Promise<Projet | null> {
    return projetRepository.findById(id);
  },

  getByCode(code: string): Promise<Projet | null> {
    return projetRepository.findByCode(code);
  },

  async create(input: CreateProjetInput, actor: User, req: Request): Promise<Projet> {
    const safeInput = {
      ...input,
      customData: await schemaService.sanitizeCustomData('projets', input.customData),
    };
    const created = await projetRepository.insert(safeInput);
    await auditService.log({
      type: 'projet.create',
      entiteType: 'projet',
      entiteId: created.idProjet,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateProjetInput,
    actor: User,
    req: Request,
  ): Promise<Projet> {
    const before = await projetRepository.findById(id);
    if (!before) throw new NotFoundError('Projet introuvable');

    const safePatch: UpdateProjetInput =
      'customData' in patch
        ? {
            ...patch,
            customData: {
              ...before.customData,
              ...(await schemaService.sanitizeCustomData('projets', patch.customData)),
            },
          }
        : patch;
    const updated = await projetRepository.update(id, safePatch);
    if (!updated) throw new NotFoundError('Projet introuvable');

    await auditService.log({
      type: 'projet.update',
      entiteType: 'projet',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async deactivate(id: number, actor: User, req: Request): Promise<Projet> {
    const updated = await projetRepository.update(id, { actif: false });
    if (!updated) throw new NotFoundError('Projet introuvable');
    await auditService.log({
      type: 'projet.deactivate',
      entiteType: 'projet',
      entiteId: id,
      actorUserId: actor.idUser,
      req,
    });
    return updated;
  },
};
