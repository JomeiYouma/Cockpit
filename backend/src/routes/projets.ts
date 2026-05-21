import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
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
import type {
  CreateProjetInput,
  UpdateProjetInput,
  ListProjetsFilters,
} from '../domain/projet';
import type {
  AttachContactProjetInput,
  UpdateContactProjetInput,
} from '../domain/contactProjet';
import type {
  AttachOrganisationProjetInput,
  UpdateOrganisationProjetInput,
} from '../domain/organisationProjet';

export const projetsRouter = Router();

projetsRouter.use(authRequired);
projetsRouter.use(requireWriteAccess);

// =========================================================
// CRUD projets
// =========================================================

projetsRouter.get('/', validate(listProjetsQuerySchema, 'query'), async (req, res, next) => {
  try {
    const result = await projetService.list(req.query as unknown as ListProjetsFilters);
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
      const { code } = req.params as unknown as { code: string };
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
    const { id } = req.params as unknown as { id: number };
    const projet = await projetService.getById(id);
    if (!projet) throw new NotFoundError('Projet introuvable');
    res.json({ projet });
  } catch (err) {
    next(err);
  }
});

projetsRouter.post('/', validate(createProjetSchema, 'body'), async (req, res, next) => {
  try {
    const created = await projetService.create(req.body as CreateProjetInput, req.user!, req);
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
      const { id } = req.params as unknown as { id: number };
      const updated = await projetService.update(
        id,
        req.body as UpdateProjetInput,
        req.user!,
        req,
      );
      res.json({ projet: updated });
    } catch (err) {
      next(err);
    }
  },
);

projetsRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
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
      const { id } = req.params as unknown as { id: number };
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
      const { id } = req.params as unknown as { id: number };
      const created = await contactProjetService.attach(
        id,
        req.body as AttachContactProjetInput,
        req.user!,
        req,
      );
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
      const { linkId } = req.params as unknown as { id: number; linkId: number };
      const updated = await contactProjetService.update(
        linkId,
        req.body as UpdateContactProjetInput,
        req.user!,
        req,
      );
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
      const { linkId } = req.params as unknown as { id: number; linkId: number };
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
      const { id } = req.params as unknown as { id: number };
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
      const { id } = req.params as unknown as { id: number };
      const created = await organisationProjetService.attach(
        id,
        req.body as AttachOrganisationProjetInput,
        req.user!,
        req,
      );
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
      const { linkId } = req.params as unknown as { id: number; linkId: number };
      const updated = await organisationProjetService.update(
        linkId,
        req.body as UpdateOrganisationProjetInput,
        req.user!,
        req,
      );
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
      const { linkId } = req.params as unknown as { id: number; linkId: number };
      await organisationProjetService.detach(linkId, req.user!, req);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
