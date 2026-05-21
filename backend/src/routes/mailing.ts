import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { mailingSegmentService } from '../services/mailingSegmentService';
import { contactMailingService } from '../services/contactMailingService';
import {
  createMailingSegmentSchema,
  updateMailingSegmentSchema,
  listMailingSegmentsQuerySchema,
} from '../schemas/mailingSegment';
import {
  createContactMailingSchema,
  updateContactMailingSchema,
  listContactMailingQuerySchema,
} from '../schemas/contactMailing';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateMailingSegmentInput,
  UpdateMailingSegmentInput,
  ListMailingSegmentsFilters,
} from '../domain/mailingSegment';
import type {
  CreateContactMailingInput,
  UpdateContactMailingInput,
  ListContactMailingFilters,
} from '../domain/contactMailing';

export const mailingRouter = Router();

mailingRouter.use(authRequired);
mailingRouter.use(requireWriteAccess);

// =========================================================
// Segments (référentiel des listes Sendy)
// =========================================================

mailingRouter.get(
  '/segments',
  validate(listMailingSegmentsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await mailingSegmentService.list(
        req.query as unknown as ListMailingSegmentsFilters,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.get(
  '/segments/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const segment = await mailingSegmentService.getById(id);
      if (!segment) throw new NotFoundError('Segment introuvable');
      res.json({ segment });
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.post(
  '/segments',
  validate(createMailingSegmentSchema, 'body'),
  async (req, res, next) => {
    try {
      const created = await mailingSegmentService.create(
        req.body as CreateMailingSegmentInput,
        req.user!,
        req,
      );
      res.status(201).json({ segment: created });
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.patch(
  '/segments/:id',
  validate(idParamSchema, 'params'),
  validate(updateMailingSegmentSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await mailingSegmentService.update(
        id,
        req.body as UpdateMailingSegmentInput,
        req.user!,
        req,
      );
      res.json({ segment: updated });
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.delete(
  '/segments/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await mailingSegmentService.deactivate(id, req.user!, req);
      res.json({ segment: updated });
    } catch (err) {
      next(err);
    }
  },
);

// =========================================================
// Souscriptions (contact ↔ segment)
// =========================================================

mailingRouter.get(
  '/subscriptions',
  validate(listContactMailingQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await contactMailingService.list(
        req.query as unknown as ListContactMailingFilters,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.get(
  '/subscriptions/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const subscription = await contactMailingService.getById(id);
      if (!subscription) throw new NotFoundError('Abonnement introuvable');
      res.json({ subscription });
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.post(
  '/subscriptions',
  validate(createContactMailingSchema, 'body'),
  async (req, res, next) => {
    try {
      const created = await contactMailingService.create(
        req.body as CreateContactMailingInput,
        req.user!,
        req,
      );
      res.status(201).json({ subscription: created });
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.patch(
  '/subscriptions/:id',
  validate(idParamSchema, 'params'),
  validate(updateContactMailingSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await contactMailingService.update(
        id,
        req.body as UpdateContactMailingInput,
        req.user!,
        req,
      );
      res.json({ subscription: updated });
    } catch (err) {
      next(err);
    }
  },
);

mailingRouter.delete(
  '/subscriptions/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await contactMailingService.unsubscribe(id, req.user!, req);
      res.json({ subscription: updated });
    } catch (err) {
      next(err);
    }
  },
);

// =========================================================
// Synchronisation Sendy (admin uniquement)
// =========================================================

mailingRouter.post('/sync', requireRole('admin'), async (req, res, next) => {
  try {
    const result = await contactMailingService.sync(req.user!, req);
    res.json(result);
  } catch (err) {
    next(err);
  }
});
