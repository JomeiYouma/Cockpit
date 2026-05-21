import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { evenementService } from '../services/evenementService';
import { evenementContactService } from '../services/evenementContactService';
import {
  createEvenementSchema,
  updateEvenementSchema,
  listEvenementsQuerySchema,
} from '../schemas/evenement';
import {
  attachEvenementContactSchema,
  updateEvenementContactSchema,
  evenementLinkIdsParamSchema,
} from '../schemas/evenementContact';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateEvenementInput,
  UpdateEvenementInput,
  ListEvenementsFilters,
} from '../domain/evenement';
import type {
  AttachEvenementContactInput,
  UpdateEvenementContactInput,
} from '../domain/evenementContact';

export const evenementsRouter = Router();

evenementsRouter.use(authRequired);
evenementsRouter.use(requireWriteAccess);

evenementsRouter.get(
  '/',
  validate(listEvenementsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await evenementService.list(req.query as unknown as ListEvenementsFilters);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const evenement = await evenementService.getById(id);
    if (!evenement) throw new NotFoundError('Événement introuvable');
    res.json({ evenement });
  } catch (err) {
    next(err);
  }
});

evenementsRouter.post('/', validate(createEvenementSchema, 'body'), async (req, res, next) => {
  try {
    const created = await evenementService.create(
      req.body as CreateEvenementInput,
      req.user!,
      req,
    );
    res.status(201).json({ evenement: created });
  } catch (err) {
    next(err);
  }
});

evenementsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateEvenementSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await evenementService.update(
        id,
        req.body as UpdateEvenementInput,
        req.user!,
        req,
      );
      res.json({ evenement: updated });
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    await evenementService.delete(id, req.user!, req);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// =========================================================
// Sous-ressource : contacts présents à un événement
// =========================================================

evenementsRouter.get(
  '/:id/contacts',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const items = await evenementContactService.listForEvenement(id);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.post(
  '/:id/contacts',
  validate(idParamSchema, 'params'),
  validate(attachEvenementContactSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const created = await evenementContactService.attach(
        id,
        req.body as AttachEvenementContactInput,
        req.user!,
        req,
      );
      res.status(201).json({ link: created });
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.patch(
  '/:id/contacts/:linkId',
  validate(evenementLinkIdsParamSchema, 'params'),
  validate(updateEvenementContactSchema, 'body'),
  async (req, res, next) => {
    try {
      const { linkId } = req.params as unknown as { id: number; linkId: number };
      const updated = await evenementContactService.update(
        linkId,
        req.body as UpdateEvenementContactInput,
        req.user!,
        req,
      );
      res.json({ link: updated });
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.delete(
  '/:id/contacts/:linkId',
  validate(evenementLinkIdsParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { linkId } = req.params as unknown as { id: number; linkId: number };
      await evenementContactService.detach(linkId, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
