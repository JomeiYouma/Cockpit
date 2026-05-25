import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
import { projetService } from '../services/projetService';
import { contactProjetService } from '../services/contactProjetService';
import { organisationProjetService } from '../services/organisationProjetService';
import {
  createProjetSchema,
  updateProjetSchema,
  listProjetsQuerySchema,
  codeParamSchema,
} from '../schemas/projet';
import {
  attachContactProjetSchema,
  updateContactProjetSchema,
  linkIdsParamSchema,
} from '../schemas/contactProjet';
import {
  attachOrganisationProjetSchema,
  updateOrganisationProjetSchema,
} from '../schemas/organisationProjet';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';

export const projetsRouter = Router();

projetsRouter.use(authRequired);
projetsRouter.use(requireWriteAccess);

// =========================================================
// CRUD projets
// =========================================================

projetsRouter.get('/', validate(listProjetsQuerySchema, 'query'), async (req, res, next) => {
  try {
    const filters = parsed(req, listProjetsQuerySchema, 'query');
    const result = await projetService.list(filters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

projetsRouter.get(
  '/code/:code',
  validate(codeParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { code } = parsed(req, codeParamSchema, 'params');
      const projet = await projetService.getByCode(code);
      if (!projet) throw new NotFoundError('Projet introuvable');
      res.json({ projet });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
    const projet = await projetService.getById(id);
    if (!projet) throw new NotFoundError('Projet introuvable');
    res.json({ projet });
  } catch (err) {
    next(err);
  }
});

projetsRouter.post('/', validate(createProjetSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, createProjetSchema);
    const created = await projetService.create(input, req.user!, req);
    res.status(201).json({ projet: created });
  } catch (err) {
    next(err);
  }
});

projetsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateProjetSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const patch = parsed(req, updateProjetSchema);
      const updated = await projetService.update(id, patch, req.user!, req);
      res.json({ projet: updated });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
    const updated = await projetService.deactivate(id, req.user!, req);
    res.json({ projet: updated });
  } catch (err) {
    next(err);
  }
});

// =========================================================
// Sous-ressource : contacts rattachés à un projet
// =========================================================

projetsRouter.get(
  '/:id/contacts',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const items = await contactProjetService.listForProjet(id);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.post(
  '/:id/contacts',
  validate(idParamSchema, 'params'),
  validate(attachContactProjetSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const input = parsed(req, attachContactProjetSchema);
      const created = await contactProjetService.attach(id, input, req.user!, req);
      res.status(201).json({ link: created });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.patch(
  '/:id/contacts/:linkId',
  validate(linkIdsParamSchema, 'params'),
  validate(updateContactProjetSchema, 'body'),
  async (req, res, next) => {
    try {
      const { linkId } = parsed(req, linkIdsParamSchema, 'params');
      const patch = parsed(req, updateContactProjetSchema);
      const updated = await contactProjetService.update(linkId, patch, req.user!, req);
      res.json({ link: updated });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.delete(
  '/:id/contacts/:linkId',
  validate(linkIdsParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { linkId } = parsed(req, linkIdsParamSchema, 'params');
      await contactProjetService.detach(linkId, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

// =========================================================
// Sous-ressource : organisations rattachées à un projet
// =========================================================

projetsRouter.get(
  '/:id/organisations',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const items = await organisationProjetService.listForProjet(id);
      res.json({ items });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.post(
  '/:id/organisations',
  validate(idParamSchema, 'params'),
  validate(attachOrganisationProjetSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      const input = parsed(req, attachOrganisationProjetSchema);
      const created = await organisationProjetService.attach(id, input, req.user!, req);
      res.status(201).json({ link: created });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.patch(
  '/:id/organisations/:linkId',
  validate(linkIdsParamSchema, 'params'),
  validate(updateOrganisationProjetSchema, 'body'),
  async (req, res, next) => {
    try {
      const { linkId } = parsed(req, linkIdsParamSchema, 'params');
      const patch = parsed(req, updateOrganisationProjetSchema);
      const updated = await organisationProjetService.update(linkId, patch, req.user!, req);
      res.json({ link: updated });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.delete(
  '/:id/organisations/:linkId',
  validate(linkIdsParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { linkId } = parsed(req, linkIdsParamSchema, 'params');
      await organisationProjetService.detach(linkId, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
