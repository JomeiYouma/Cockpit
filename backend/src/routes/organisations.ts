import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { organisationService } from '../services/organisationService';
import { organisationProjetService } from '../services/organisationProjetService';
import {
  createOrganisationSchema,
  updateOrganisationSchema,
  listOrganisationsQuerySchema,
  createOrganisationQuerySchema,
} from '../schemas/organisation';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateOrganisationInput,
  UpdateOrganisationInput,
  ListOrganisationsFilters,
} from '../domain/organisation';

export const organisationsRouter = Router();

organisationsRouter.use(authRequired);
organisationsRouter.use(requireWriteAccess);

organisationsRouter.get(
  '/:id/projets',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const exists = await organisationService.getById(id);
      if (!exists) throw new NotFoundError('Organisation introuvable');
      const items = await organisationProjetService.listForOrganisation(id);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

organisationsRouter.get(
  '/',
  validate(listOrganisationsQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await organisationService.list(req.query as unknown as ListOrganisationsFilters);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

organisationsRouter.get(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const org = await organisationService.getById(id);
      if (!org) throw new NotFoundError('Organisation introuvable');
      res.json({ organisation: org });
    } catch (err) {
      next(err);
    }
  },
);

organisationsRouter.post(
  '/',
  validate(createOrganisationQuerySchema, 'query'),
  validate(createOrganisationSchema, 'body'),
  async (req, res, next) => {
    try {
      const { force } = req.query as unknown as { force: boolean };
      const input = req.body as CreateOrganisationInput;
      const created = await organisationService.create(input, req.user!, req, { force });
      res.status(201).json({ organisation: created });
    } catch (err) {
      next(err);
    }
  },
);

organisationsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateOrganisationSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const patch = req.body as UpdateOrganisationInput;
      const updated = await organisationService.update(id, patch, req.user!, req);
      res.json({ organisation: updated });
    } catch (err) {
      next(err);
    }
  },
);

organisationsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await organisationService.deactivate(id, req.user!, req);
      res.json({ organisation: updated });
    } catch (err) {
      next(err);
    }
  },
);
