import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
import { noteService } from '../services/noteService';
import { idParamSchema } from '../schemas/common';
import { createNoteSchema, listNotesSchema, updateNoteSchema } from '../schemas/note';
import { NotFoundError } from '../lib/errors';

export const notesRouter = Router();

notesRouter.use(authRequired);
notesRouter.use(requireWriteAccess);

notesRouter.get('/', validate(listNotesSchema, 'query'), async (req, res, next) => {
  try {
    const filters = parsed(req, listNotesSchema, 'query');
    const result = await noteService.list(filters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

notesRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
    const note = await noteService.getById(id);
    if (!note) throw new NotFoundError('Note introuvable');
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

notesRouter.post('/', validate(createNoteSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, createNoteSchema);
    const note = await noteService.create(
      { ...input, idUser: req.user!.idUser },
      req.user!,
      req,
    );
    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});

notesRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateNoteSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const patch = parsed(req, updateNoteSchema);
      const note = await noteService.update(id, patch, req.user!, req);
      res.json({ note });
    } catch (err) {
      next(err);
    }
  },
);

notesRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      await noteService.delete(id, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
