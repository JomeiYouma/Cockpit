import type { Request } from 'express';
import { noteRepository } from '../repositories/noteRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  Note,
  CreateNoteInput,
  UpdateNoteInput,
  ListNotesFilters,
} from '../domain/note';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const noteService = {
  list(filters: ListNotesFilters): Promise<PaginatedResult<Note>> {
    return noteRepository.list(filters);
  },

  getById(id: number): Promise<Note | null> {
    return noteRepository.findById(id);
  },

  async create(input: CreateNoteInput, actor: User, req: Request): Promise<Note> {
    const note = await noteRepository.insert(input);
    await auditService.log({
      type: 'note.create',
      entiteType: 'note',
      entiteId: note.idNote,
      actorUserId: actor.idUser,
      payload: { titre: note.titre },
      req,
    });
    return note;
  },

  async update(
    id: number,
    patch: UpdateNoteInput,
    actor: User,
    req: Request,
  ): Promise<Note> {
    const before = await noteRepository.findById(id);
    if (!before) throw new NotFoundError('Note introuvable');
    const updated = await noteRepository.update(id, patch);
    if (!updated) throw new NotFoundError('Note introuvable');
    await auditService.log({
      type: 'note.update',
      entiteType: 'note',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch },
      req,
    });
    return updated;
  },

  async delete(id: number, actor: User, req: Request): Promise<void> {
    const note = await noteRepository.findById(id);
    if (!note) throw new NotFoundError('Note introuvable');
    await noteRepository.delete(id);
    await auditService.log({
      type: 'note.delete',
      entiteType: 'note',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { titre: note.titre },
      req,
    });
  },
};
