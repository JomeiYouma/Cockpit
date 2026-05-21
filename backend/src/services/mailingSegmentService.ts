import type { Request } from 'express';
import { mailingSegmentRepository } from '../repositories/mailingSegmentRepository';
import { auditService } from './auditService';
import { NotFoundError } from '../lib/errors';
import type {
  MailingSegment,
  CreateMailingSegmentInput,
  UpdateMailingSegmentInput,
  ListMailingSegmentsFilters,
} from '../domain/mailingSegment';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const mailingSegmentService = {
  list(filters: ListMailingSegmentsFilters): Promise<PaginatedResult<MailingSegment>> {
    return mailingSegmentRepository.list(filters);
  },

  getById(id: number): Promise<MailingSegment | null> {
    return mailingSegmentRepository.findById(id);
  },

  async create(
    input: CreateMailingSegmentInput,
    actor: User,
    req: Request,
  ): Promise<MailingSegment> {
    const created = await mailingSegmentRepository.insert(input);
    await auditService.log({
      type: 'mailing_segment.create',
      entiteType: 'mailing_segment',
      entiteId: created.idSegment,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateMailingSegmentInput,
    actor: User,
    req: Request,
  ): Promise<MailingSegment> {
    const before = await mailingSegmentRepository.findById(id);
    if (!before) throw new NotFoundError('Segment introuvable');

    const updated = await mailingSegmentRepository.update(id, patch);
    if (!updated) throw new NotFoundError('Segment introuvable');

    await auditService.log({
      type: 'mailing_segment.update',
      entiteType: 'mailing_segment',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async deactivate(id: number, actor: User, req: Request): Promise<MailingSegment> {
    const updated = await mailingSegmentRepository.update(id, { actif: false });
    if (!updated) throw new NotFoundError('Segment introuvable');
    await auditService.log({
      type: 'mailing_segment.deactivate',
      entiteType: 'mailing_segment',
      entiteId: id,
      actorUserId: actor.idUser,
      req,
    });
    return updated;
  },
};
