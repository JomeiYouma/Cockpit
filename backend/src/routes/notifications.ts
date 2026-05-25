import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { validate, parsed } from '../middleware/validate';
import { notificationRepository } from '../repositories/notificationRepository';
import { idParamSchema } from '../schemas/common';

export const notificationsRouter = Router();

notificationsRouter.use(authRequired);

/** Liste les notifications du user (30 dernières) + compteur de non-lues. */
notificationsRouter.get('/', async (req, res, next) => {
  try {
    const [items, unread] = await Promise.all([
      notificationRepository.listByUser(req.user!.idUser, 30),
      notificationRepository.countUnread(req.user!.idUser),
    ]);
    res.json({ items, unread });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get('/unread-count', async (req, res, next) => {
  try {
    const unread = await notificationRepository.countUnread(req.user!.idUser);
    res.json({ unread });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post(
  '/:id/read',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      await notificationRepository.markRead(id, req.user!.idUser);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

notificationsRouter.post('/read-all', async (req, res, next) => {
  try {
    await notificationRepository.markAllRead(req.user!.idUser);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

notificationsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      await notificationRepository.delete(id, req.user!.idUser);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
