import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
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

export const templatesRouter = Router();

templatesRouter.use(authRequired);
templatesRouter.use(requireWriteAccess);

templatesRouter.get('/', validate(listTemplatesQuerySchema, 'query'), async (req, res, next) => {
  try {
    const filters = parsed(req, listTemplatesQuerySchema, 'query');
    const result = await templateEmailService.list(filters);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

templatesRouter.get('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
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
      const { id } = parsed(req, idParamSchema, 'params');
      const variables = await templateEmailService.extractVariables(id);
      res.json({ variables });
    } catch (err) {
      next(err);
    }
  },
);

templatesRouter.post('/', validate(createTemplateSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, createTemplateSchema);
    const created = await templateEmailService.create(input, req.user!, req);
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
      const { id } = parsed(req, idParamSchema, 'params');
      const patch = parsed(req, updateTemplateSchema);
      const updated = await templateEmailService.update(id, patch, req.user!, req);
      res.json({ template: updated });
    } catch (err) {
      next(err);
    }
  },
);

templatesRouter.delete('/:id', validate(idParamSchema, 'params'), async (req, res, next) => {
  try {
    const { id } = parsed(req, idParamSchema, 'params');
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
      const { id } = parsed(req, idParamSchema, 'params');
      const input = parsed(req, renderTemplateSchema);
      const rendered = await templateEmailService.render(id, input);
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
      const { id } = parsed(req, idParamSchema, 'params');
      const input = parsed(req, sendFromTemplateSchema);
      const result = await gmailService.sendFromTemplate(id, input, req.user!, req, 'send');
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
      const { id } = parsed(req, idParamSchema, 'params');
      const input = parsed(req, sendFromTemplateSchema);
      const result = await gmailService.sendFromTemplate(id, input, req.user!, req, 'draft');
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },
);
