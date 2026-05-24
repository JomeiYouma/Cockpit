import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { notionService } from '../services/notionService';
import { NotFoundError } from '../lib/errors';

export const notionRouter = Router();

notionRouter.use(authRequired);

notionRouter.get('/status', (_req, res) => {
  res.json(notionService.getStatus());
});

notionRouter.get('/pages', async (_req, res, next) => {
  try {
    const items = await notionService.list(200);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

notionRouter.get('/pages/:id', async (req, res, next) => {
  try {
    const page = await notionService.getById(req.params.id);
    if (!page) throw new NotFoundError('Page Notion introuvable');
    res.json({ page });
  } catch (err) {
    next(err);
  }
});

notionRouter.post('/sync', async (_req, res, next) => {
  try {
    const result = await notionService.sync();
    res.json(result);
  } catch (err) {
    next(err);
  }
});
