import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
import { interactionService } from '../services/interactionService';
import {
  createInteractionSchema,
  updateInteractionSchema,
  listInteractionsQuerySchema,
} from '../schemas/interaction';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';

export const interactionsRouter = Router();

interactionsRouter.use(authRequired);
interactionsRouter.use(requireWriteAccess);

interactionsRouter.get(
  '/',
  validate(listInteractionsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const filters = parsed(req, listInteractionsQuerySchema, 'query');
      const result = await interactionService.list(filters);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

interactionsRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const interaction = await interactionService.getById(id);
      if (!interaction) throw new NotFoundError('Interaction introuvable');
      res.json({ interaction });
    } catch (err) {
      next(err);
    }
  },
);

interactionsRouter.post('/', validate(createInteractionSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, createInteractionSchema);
    const created = await interactionService.create(input, req.user!, req);
    res.status(201).json({ interaction: created });
  } catch (err) {
    next(err);
  }
});

interactionsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateInteractionSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const patch = parsed(req, updateInteractionSchema);
      const updated = await interactionService.update(id, patch, req.user!, req);
      res.json({ interaction: updated });
    } catch (err) {
      next(err);
    }
  },
);

interactionsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      await interactionService.delete(id, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
