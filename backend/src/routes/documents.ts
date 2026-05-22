import fs from 'node:fs';
import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { documentService } from '../services/documentService';
import { documentUpload, decodeOriginalName, resolveDocumentPath } from '../lib/upload';
import { paginationSchema, idParamSchema } from '../schemas/common';
import { ValidationError, NotFoundError } from '../lib/errors';
import type { UpdateDocumentInput } from '../domain/document';

export const documentsRouter = Router();

documentsRouter.use(authRequired);
documentsRouter.use(requireWriteAccess);

const listSchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  categorie: z.string().max(100).optional(),
  contactAssocie: z.coerce.number().int().positive().optional(),
  organisationAssociee: z.coerce.number().int().positive().optional(),
  projetAssocie: z.coerce.number().int().positive().optional(),
  evenementAssocie: z.coerce.number().int().positive().optional(),
});

documentsRouter.get('/', validate(listSchema, 'query'), async (req, res, next) => {
  try {
    const result = await documentService.list(req.query as never);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

/** Coerce un champ texte de formulaire multipart en entier optionnel. */
function optInt(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

/** Upload d'un document (multipart/form-data, champ fichier `fichier`). */
documentsRouter.post('/', documentUpload.single('fichier'), async (req, res, next) => {
  try {
    if (!req.file) throw new ValidationError('Aucun fichier fourni (champ `fichier`).');
    const body = req.body as Record<string, string>;
    const nom = (body.nom ?? '').trim() || decodeOriginalName(req.file.originalname);

    const doc = await documentService.create(
      {
        nom,
        description: body.description?.trim() || undefined,
        categorie: body.categorie?.trim() || undefined,
        nomFichier: decodeOriginalName(req.file.originalname),
        cheminStockage: req.file.filename,
        typeMime: req.file.mimetype,
        tailleOctets: req.file.size,
        contactAssocie: optInt(body.contactAssocie),
        organisationAssociee: optInt(body.organisationAssociee),
        projetAssocie: optInt(body.projetAssocie),
        evenementAssocie: optInt(body.evenementAssocie),
        uploadedBy: req.user!.idUser,
      },
      req.user!,
      req,
    );
    res.status(201).json({ document: doc });
  } catch (err) {
    // Si l'insert DB échoue, on nettoie le fichier orphelin.
    if (req.file) {
      fs.promises.unlink(req.file.path).catch(() => undefined);
    }
    next(err);
  }
});

/** Téléchargement du fichier. */
documentsRouter.get(
  '/:id/download',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const doc = await documentService.getById(id);
      if (!doc) throw new NotFoundError('Document introuvable');

      const filePath = resolveDocumentPath(doc.cheminStockage);
      if (!fs.existsSync(filePath)) {
        throw new NotFoundError('Fichier absent du stockage');
      }
      if (doc.typeMime) res.type(doc.typeMime);
      res.download(filePath, doc.nomFichier);
    } catch (err) {
      next(err);
    }
  },
);

documentsRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const doc = await documentService.getById(id);
    if (!doc) throw new NotFoundError('Document introuvable');
    res.json({ document: doc });
  } catch (err) {
    next(err);
  }
});

const updateSchema = z
  .object({
    nom: z.string().min(1).max(300).optional(),
    description: z.string().max(5000).nullable().optional(),
    categorie: z.string().max(100).nullable().optional(),
    contactAssocie: z.number().int().positive().nullable().optional(),
    organisationAssociee: z.number().int().positive().nullable().optional(),
    projetAssocie: z.number().int().positive().nullable().optional(),
    evenementAssocie: z.number().int().positive().nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

documentsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await documentService.update(
        id,
        req.body as UpdateDocumentInput,
        req.user!,
        req,
      );
      res.json({ document: updated });
    } catch (err) {
      next(err);
    }
  },
);

documentsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      await documentService.delete(id, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
