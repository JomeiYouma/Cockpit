import fs from 'node:fs';
import type { Request } from 'express';
import { documentRepository } from '../repositories/documentRepository';
import { auditService } from './auditService';
import { resolveDocumentPath } from '../lib/upload';
import { NotFoundError } from '../lib/errors';
import { logger } from '../config/logger';
import type {
  Document,
  CreateDocumentInput,
  UpdateDocumentInput,
  ListDocumentsFilters,
} from '../domain/document';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const documentService = {
  list(filters: ListDocumentsFilters): Promise<PaginatedResult<Document>> {
    return documentRepository.list(filters);
  },

  getById(id: number): Promise<Document | null> {
    return documentRepository.findById(id);
  },

  async create(
    input: CreateDocumentInput,
    actor: User,
    req: Request,
  ): Promise<Document> {
    const doc = await documentRepository.insert(input);
    await auditService.log({
      type: 'document.create',
      entiteType: 'document',
      entiteId: doc.idDocument,
      actorUserId: actor.idUser,
      payload: { nom: doc.nom, tailleOctets: doc.tailleOctets },
      req,
    });
    return doc;
  },

  async update(
    id: number,
    patch: UpdateDocumentInput,
    actor: User,
    req: Request,
  ): Promise<Document> {
    const before = await documentRepository.findById(id);
    if (!before) throw new NotFoundError('Document introuvable');
    const updated = await documentRepository.update(id, patch);
    if (!updated) throw new NotFoundError('Document introuvable');
    await auditService.log({
      type: 'document.update',
      entiteType: 'document',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch },
      req,
    });
    return updated;
  },

  /** Supprime un document : la ligne DB puis le fichier sur disque. */
  async delete(id: number, actor: User, req: Request): Promise<void> {
    const doc = await documentRepository.findById(id);
    if (!doc) throw new NotFoundError('Document introuvable');

    await documentRepository.delete(id);
    try {
      await fs.promises.unlink(resolveDocumentPath(doc.cheminStockage));
    } catch (err) {
      logger.warn({ err, id }, 'Fichier document déjà absent à la suppression');
    }

    await auditService.log({
      type: 'document.delete',
      entiteType: 'document',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { nom: doc.nom },
      req,
    });
  },
};
