import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate, parsed } from '../middleware/validate';
import { whatsappService } from '../services/whatsappService';
import { idParamSchema } from '../schemas/common';

export const whatsappRouter = Router();

whatsappRouter.use(authRequired);

whatsappRouter.get('/status', (_req, res) => {
  res.json(whatsappService.getStatus());
});

whatsappRouter.get('/chats', async (_req, res, next) => {
  try {
    const items = await whatsappService.listChats();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

whatsappRouter.post('/chats/discover', async (_req, res, next) => {
  try {
    const items = await whatsappService.discoverChats();
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

const setFollowedSchema = z.object({
  chatIds: z.array(z.string().min(1)).max(500),
});

whatsappRouter.post(
  '/chats/followed',
  validate(setFollowedSchema, 'body'),
  async (req, res, next) => {
    try {
      const { chatIds } = parsed(req, setFollowedSchema);
      await whatsappService.setFollowed(chatIds);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

whatsappRouter.post('/sync', async (_req, res, next) => {
  try {
    const result = await whatsappService.sync();
    res.json(result);
  } catch (err) {
    next(err);
  }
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
      const { id } = parsed(req, idParamSchema, 'params');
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
