import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { validate, parsed } from '../middleware/validate';
import { discordService } from '../services/discordService';
import { idParamSchema } from '../schemas/common';

export const discordRouter = Router();

discordRouter.use(authRequired);

discordRouter.get('/status', (_req, res) => {
  res.json(discordService.getStatus());
});

discordRouter.get('/messages', async (_req, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      discordService.list(100),
      discordService.countUnread(),
    ]);
    res.json({ items, unread });
  } catch (err) {
    next(err);
  }
});

discordRouter.post(
  '/messages/:id/read',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      await discordService.markRead(id);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

discordRouter.post('/messages/read-all', async (_req, res, next) => {
  try {
    await discordService.markAllRead();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
