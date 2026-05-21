import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { tacheService } from '../services/tacheService';
import {
  createTacheSchema,
  updateTacheSchema,
  listTachesQuerySchema,
} from '../schemas/tache';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateTacheInput,
  UpdateTacheInput,
  ListTachesFilters,
} from '../domain/tache';

export const tachesRouter = Router();

tachesRouter.use(authRequired);
tachesRouter.use(requireWriteAccess);

tachesRouter.get('/', validate(listTachesQuerySchema, 'query'), async (req, res, next) => {
  try {
    const result = await tacheService.list(req.query as unknown as ListTachesFilters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

tachesRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const tache = await tacheService.getById(id);
    if (!tache) throw new NotFoundError('Tâche introuvable');
    res.json({ tache });
  } catch (err) {
    next(err);
  }
});

tachesRouter.post('/', validate(createTacheSchema, 'body'), async (req, res, next) => {
  try {
    const created = await tacheService.create(req.body as CreateTacheInput, req.user!, req);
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
      const { id } = req.params as unknown as { id: number };
      const updated = await tacheService.update(
        id,
        req.body as UpdateTacheInput,
        req.user!,
        req,
      );
      res.json({ tache: updated });
    } catch (err) {
      next(err);
    }
  },
);

tachesRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    await tacheService.delete(id, req.user!, req);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
