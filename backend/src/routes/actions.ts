import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { actionService } from '../services/actionService';
import {
  createActionSchema,
  updateActionSchema,
  listActionsQuerySchema,
} from '../schemas/action';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateActionInput,
  UpdateActionInput,
  ListActionsFilters,
} from '../domain/action';

export const actionsRouter = Router();

actionsRouter.use(authRequired);
actionsRouter.use(requireWriteAccess);

actionsRouter.get('/', validate(listActionsQuerySchema, 'query'), async (req, res, next) => {
  try {
    const result = await actionService.list(req.query as unknown as ListActionsFilters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

actionsRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const action = await actionService.getById(id);
    if (!action) throw new NotFoundError('Action introuvable');
    res.json({ action });
  } catch (err) {
    next(err);
  }
});

actionsRouter.post('/', validate(createActionSchema, 'body'), async (req, res, next) => {
  try {
    const created = await actionService.create(req.body as CreateActionInput, req.user!, req);
    res.status(201).json({ action: created });
  } catch (err) {
    next(err);
  }
});

actionsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateActionSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await actionService.update(
        id,
        req.body as UpdateActionInput,
        req.user!,
        req,
      );
      res.json({ action: updated });
    } catch (err) {
      next(err);
    }
  },
);

actionsRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    await actionService.delete(id, req.user!, req);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
