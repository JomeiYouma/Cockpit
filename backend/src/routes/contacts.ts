import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { contactService } from '../services/contactService';
import { contactProjetService } from '../services/contactProjetService';
import { evenementContactService } from '../services/evenementContactService';
import {
  createContactSchema,
  updateContactSchema,
  listContactsQuerySchema,
  createContactQuerySchema,
} from '../schemas/contact';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateContactInput,
  UpdateContactInput,
  ListContactsFilters,
} from '../domain/contact';

export const contactsRouter = Router();

contactsRouter.use(authRequired);
contactsRouter.use(requireWriteAccess);

contactsRouter.get(
  '/:id/projets',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const exists = await contactService.getById(id);
      if (!exists) throw new NotFoundError('Contact introuvable');
      const items = await contactProjetService.listForContact(id);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

contactsRouter.get(
  '/:id/evenements',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const exists = await contactService.getById(id);
      if (!exists) throw new NotFoundError('Contact introuvable');
      const items = await evenementContactService.listForContact(id);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

contactsRouter.get(
  '/',
  validate(listContactsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await contactService.list(req.query as unknown as ListContactsFilters);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

contactsRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const contact = await contactService.getById(id);
      if (!contact) throw new NotFoundError('Contact introuvable');
      res.json({ contact });
    } catch (err) {
      next(err);
    }
  },
);

contactsRouter.post(
  '/',
  validate(createContactQuerySchema, 'query'),
  validate(createContactSchema, 'body'),
  async (req, res, next) => {
    try {
      const { force } = req.query as unknown as { force: boolean };
      const input = req.body as CreateContactInput;
      const created = await contactService.create(input, req.user!, req, { force });
      res.status(201).json({ contact: created });
    } catch (err) {
      next(err);
    }
  },
);

contactsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateContactSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const patch = req.body as UpdateContactInput;
      const updated = await contactService.update(id, patch, req.user!, req);
      res.json({ contact: updated });
    } catch (err) {
      next(err);
    }
  },
);

contactsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await contactService.deactivate(id, req.user!, req);
      res.json({ contact: updated });
    } catch (err) {
      next(err);
    }
  },
);
