import type { Request } from 'express';
import { contactRepository } from '../repositories/contactRepository';
import { auditService } from './auditService';
import { schemaService } from './schemaService';
import { ConflictError, NotFoundError } from '../lib/errors';
import type {
  Contact,
  CreateContactInput,
  UpdateContactInput,
  ListContactsFilters,
} from '../domain/contact';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const contactService = {
  list(filters: ListContactsFilters): Promise<PaginatedResult<Contact>> {
    return contactRepository.list(filters);
  },

  getById(id: number): Promise<Contact | null> {
    return contactRepository.findById(id);
  },

  findDuplicates(
    email: string | null,
    nom: string | null,
    organisationId: number | null,
  ): Promise<Contact[]> {
    return contactRepository.findDuplicates(email, nom, organisationId);
  },

  async create(
    input: CreateContactInput,
    actor: User,
    req: Request,
    options: { force?: boolean } = {},
  ): Promise<Contact> {
    if (!options.force) {
      const duplicates = await contactRepository.findDuplicates(
        input.emailPrincipal ?? null,
        input.nom ?? null,
        input.organisationPrincipale ?? null,
      );
      if (duplicates.length > 0) {
        throw new ConflictError('Contact potentiellement déjà existant', {
          match: duplicates,
          hint: "Renvoyer la requête avec ?force=true pour créer quand même",
        });
      }
    }
    const safeInput = {
      ...input,
      customData: await schemaService.sanitizeCustomData('contacts', input.customData),
    };
    const created = await contactRepository.insert(safeInput);
    await auditService.log({
      type: 'contact.create',
      entiteType: 'contact',
      entiteId: created.idContact,
      actorUserId: actor.idUser,
      payload: { input, forced: !!options.force },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateContactInput,
    actor: User,
    req: Request,
  ): Promise<Contact> {
    const before = await contactRepository.findById(id);
    if (!before) throw new NotFoundError('Contact introuvable');

    const safePatch: UpdateContactInput =
      'customData' in patch
        ? {
            ...patch,
            customData: {
              ...before.customData,
              ...(await schemaService.sanitizeCustomData('contacts', patch.customData)),
            },
          }
        : patch;
    const updated = await contactRepository.update(id, safePatch);
    if (!updated) throw new NotFoundError('Contact introuvable');

    await auditService.log({
      type: 'contact.update',
      entiteType: 'contact',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async deactivate(id: number, actor: User, req: Request): Promise<Contact> {
    const updated = await contactRepository.update(id, { actif: false });
    if (!updated) throw new NotFoundError('Contact introuvable');
    await auditService.log({
      type: 'contact.deactivate',
      entiteType: 'contact',
      entiteId: id,
      actorUserId: actor.idUser,
      req,
    });
    return updated;
  },
};
