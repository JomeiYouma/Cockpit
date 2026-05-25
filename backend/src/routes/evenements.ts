import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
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

export const evenementsRouter = Router();

evenementsRouter.use(authRequired);
evenementsRouter.use(requireWriteAccess);

evenementsRouter.get(
  '/',
  validate(listEvenementsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const filters = parsed(req, listEvenementsQuerySchema, 'query');
      const result = await evenementService.list(filters);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
    const evenement = await evenementService.getById(id);
    if (!evenement) throw new NotFoundError('Événement introuvable');
    res.json({ evenement });
  } catch (err) {
    next(err);
  }
});

evenementsRouter.post('/', validate(createEvenementSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, createEvenementSchema);
    const created = await evenementService.create(input, req.user!, req);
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
      const { id } = parsed(req, idParamSchema, 'params');
      const patch = parsed(req, updateEvenementSchema);
      const updated = await evenementService.update(id, patch, req.user!, req);
      res.json({ evenement: updated });
    } catch (err) {
      next(err);
    }
  },
);

evenementsRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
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
      const { id } = parsed(req, idParamSchema, 'params');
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
      const { id } = parsed(req, idParamSchema, 'params');
      const input = parsed(req, attachEvenementContactSchema);
      const created = await evenementContactService.attach(id, input, req.user!, req);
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
      const { linkId } = parsed(req, evenementLinkIdsParamSchema, 'params');
      const patch = parsed(req, updateEvenementContactSchema);
      const updated = await evenementContactService.update(linkId, patch, req.user!, req);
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
      const { linkId } = parsed(req, evenementLinkIdsParamSchema, 'params');
      await evenementContactService.detach(linkId, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
