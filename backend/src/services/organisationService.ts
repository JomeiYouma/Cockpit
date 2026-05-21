import type { Request } from 'express';
import { organisationRepository } from '../repositories/organisationRepository';
import { auditService } from './auditService';
import { schemaService } from './schemaService';
import { ConflictError, NotFoundError } from '../lib/errors';
import type {
  Organisation,
  CreateOrganisationInput,
  UpdateOrganisationInput,
  ListOrganisationsFilters,
} from '../domain/organisation';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const organisationService = {
  list(filters: ListOrganisationsFilters): Promise<PaginatedResult<Organisation>> {
    return organisationRepository.list(filters);
  },

  getById(id: number): Promise<Organisation | null> {
    return organisationRepository.findById(id);
  },

  findDuplicates(nom: string, siteWeb: string | null): Promise<Organisation[]> {
    return organisationRepository.findDuplicates(nom, siteWeb);
  },

  async create(
    input: CreateOrganisationInput,
    actor: User,
    req: Request,
    options: { force?: boolean } = {},
  ): Promise<Organisation> {
    if (!options.force) {
      const duplicates = await organisationRepository.findDuplicates(
        input.nomOrganisation,
        input.siteWeb ?? null,
      );
      if (duplicates.length > 0) {
        throw new ConflictError('Organisation potentiellement déjà existante', {
          match: duplicates,
          hint: "Renvoyer la requête avec ?force=true pour créer quand même",
        });
      }
    }
    const safeInput = {
      ...input,
      customData: await schemaService.sanitizeCustomData('organisations', input.customData),
    };
    const created = await organisationRepository.insert(safeInput);
    await auditService.log({
      type: 'organisation.create',
      entiteType: 'organisation',
      entiteId: created.idOrganisation,
      actorUserId: actor.idUser,
      payload: { input, forced: !!options.force },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateOrganisationInput,
    actor: User,
    req: Request,
  ): Promise<Organisation> {
    const before = await organisationRepository.findById(id);
    if (!before) throw new NotFoundError('Organisation introuvable');

    const safePatch: UpdateOrganisationInput =
      'customData' in patch
        ? {
            ...patch,
            customData: {
              ...before.customData,
              ...(await schemaService.sanitizeCustomData('organisations', patch.customData)),
            },
          }
        : patch;
    const updated = await organisationRepository.update(id, safePatch);
    if (!updated) throw new NotFoundError('Organisation introuvable');

    await auditService.log({
      type: 'organisation.update',
      entiteType: 'organisation',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async deactivate(id: number, actor: User, req: Request): Promise<Organisation> {
    const updated = await organisationRepository.update(id, { actif: false });
    if (!updated) throw new NotFoundError('Organisation introuvable');
    await auditService.log({
      type: 'organisation.deactivate',
      entiteType: 'organisation',
      entiteId: id,
      actorUserId: actor.idUser,
      req,
    });
    return updated;
  },
};
