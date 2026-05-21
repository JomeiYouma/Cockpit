import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { templateEmailService } from '../services/templateEmailService';
import { gmailService } from '../services/gmailService';
import {
  createTemplateSchema,
  updateTemplateSchema,
  listTemplatesQuerySchema,
  renderTemplateSchema,
} from '../schemas/templateEmail';
import { sendFromTemplateSchema } from '../schemas/gmail';
import { idParamSchema } from '../schemas/common';
import { NotFoundError } from '../lib/errors';
import type {
  CreateTemplateEmailInput,
  UpdateTemplateEmailInput,
  ListTemplatesFilters,
  RenderTemplateInput,
} from '../domain/templateEmail';

export const templatesRouter = Router();

templatesRouter.use(authRequired);
templatesRouter.use(requireWriteAccess);

templatesRouter.get('/', validate(listTemplatesQuerySchema, 'query'), async (req, res, next) => {
  try {
    const result = await templateEmailService.list(req.query as unknown as ListTemplatesFilters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

templatesRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const template = await templateEmailService.getById(id);
    if (!template) throw new NotFoundError('Template introuvable');
    res.json({ template });
  } catch (err) {
    next(err);
  }
});

templatesRouter.get(
  '/:id/variables',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const variables = await templateEmailService.extractVariables(id);
      res.json({ variables });
    } catch (err) {
      next(err);
    }
  },
);

templatesRouter.post('/', validate(createTemplateSchema, 'body'), async (req, res, next) => {
  try {
    const created = await templateEmailService.create(
      req.body as CreateTemplateEmailInput,
      req.user!,
      req,
    );
    res.status(201).json({ template: created });
  } catch (err) {
    next(err);
  }
});

templatesRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateTemplateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const updated = await templateEmailService.update(
        id,
        req.body as UpdateTemplateEmailInput,
        req.user!,
        req,
      );
      res.json({ template: updated });
    } catch (err) {
      next(err);
    }
  },
);

templatesRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = req.params as unknown as { id: number };
    const updated = await templateEmailService.deactivate(id, req.user!, req);
    res.json({ template: updated });
  } catch (err) {
    next(err);
  }
});

templatesRouter.post(
  '/:id/render',
  validate(idParamSchema, 'params'),
  validate(renderTemplateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const rendered = await templateEmailService.render(id, req.body as RenderTemplateInput);
      res.json(rendered);
    } catch (err) {
      next(err);
    }
  },
);

templatesRouter.post(
  '/:id/send',
  validate(idParamSchema, 'params'),
  validate(sendFromTemplateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const result = await gmailService.sendFromTemplate(
        id,
        req.body as never,
        req.user!,
        req,
        'send',
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);

templatesRouter.post(
  '/:id/draft',
  validate(idParamSchema, 'params'),
  validate(sendFromTemplateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const result = await gmailService.sendFromTemplate(
        id,
        req.body as never,
        req.user!,
        req,
        'draft',
      );
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);
