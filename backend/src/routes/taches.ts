import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
import { tacheService } from '../services/tacheService';
import {
  createTacheSchema,
  updateTacheSchema,
  listTachesQuerySchema,
} from '../schemas/tache';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';

export const tachesRouter = Router();

tachesRouter.use(authRequired);
tachesRouter.use(requireWriteAccess);

tachesRouter.get('/', validate(listTachesQuerySchema, 'query'), async (req, res, next) => {
  try {
    const filters = parsed(req, listTachesQuerySchema, 'query');
    const result = await tacheService.list(filters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

tachesRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
    const tache = await tacheService.getById(id);
    if (!tache) throw new NotFoundError('Tâche introuvable');
    res.json({ tache });
  } catch (err) {
    next(err);
  }
});

tachesRouter.post('/', validate(createTacheSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, createTacheSchema);
    const created = await tacheService.create(input, req.user!, req);
    res.status(201).json({ tache: created });
  } catch (err) {
    next(err);
  }
});

tachesRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateTacheSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const patch = parsed(req, updateTacheSchema);
      const updated = await tacheService.update(id, patch, req.user!, req);
      res.json({ tache: updated });
    } catch (err) {
      next(err);
    }
  },
);

tachesRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
    await tacheService.delete(id, req.user!, req);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
