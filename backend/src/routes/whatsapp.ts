import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { whatsappService } from '../services/whatsappService';
import { idParamSchema } from '../schemas/common';

export const whatsappRouter = Router();

whatsappRouter.use(authRequired);

whatsappRouter.get('/status', (_req, res) => {
  res.json(whatsappService.getStatus());
});

whatsappRouter.get('/messages', async (_req, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      whatsappService.list(100),
      whatsappService.countUnread(),
    ]);
    res.json({ items, unread });
  } catch (err) {
    next(err);
  }
});

whatsappRouter.post(
  '/messages/:id/read',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      await whatsappService.markRead(id);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

whatsappRouter.post('/messages/read-all', async (_req, res, next) => {
  try {
    await whatsappService.markAllRead();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
