import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { noteService } from '../services/noteService';
import { idParamSchema } from '../schemas/common';
import { createNoteSchema, listNotesSchema, updateNoteSchema } from '../schemas/note';
import { NotFoundError } from '../lib/errors';
import type { CreateNoteInput, UpdateNoteInput } from '../domain/note';

export const notesRouter = Router();

notesRouter.use(authRequired);
notesRouter.use(requireWriteAccess);

notesRouter.get('/', validate(listNotesSchema, 'query'), async (req, res, next) => {
  try {
    const result = await noteService.list(req.query as never);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

notesRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const note = await noteService.getById(id);
    if (!note) throw new NotFoundError('Note introuvable');
    res.json({ note });
  } catch (err) {
    next(err);
  }
});

notesRouter.post('/', validate(createNoteSchema, 'body'), async (req, res, next) => {
  try {
    const note = await noteService.create(
      { ...(req.body as CreateNoteInput), idUser: req.user!.idUser },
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
      const { id } = req.params as unknown as { id: number };
      const note = await noteService.update(
        id,
        req.body as UpdateNoteInput,
        req.user!,
        req,
      );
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
      const { id } = req.params as unknown as { id: number };
      await noteService.delete(id, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
