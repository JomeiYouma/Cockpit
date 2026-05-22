import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { gmailService } from '../services/gmailService';
import { gmailInboxService } from '../services/gmailInboxService';
import { sendEmailSchema } from '../schemas/gmail';
import { paginationSchema } from '../schemas/common';

export const gmailRouter = Router();

gmailRouter.use(authRequired);
gmailRouter.use(requireWriteAccess);

// --- Envoi / brouillons ---

gmailRouter.post('/send', validate(sendEmailSchema, 'body'), async (req, res, next) => {
  try {
    const result = await gmailService.send(req.body as never, req.user!, req);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

gmailRouter.post('/draft', validate(sendEmailSchema, 'body'), async (req, res, next) => {
  try {
    const result = await gmailService.draft(req.body as never, req.user!, req);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// --- Inbox (lecture) ---

const syncSchema = z.object({
  maxMessages: z.coerce.number().int().min(1).max(200).optional(),
});

gmailRouter.post(
  '/inbox/sync',
  validate(syncSchema, 'body'),
  async (req, res, next) => {
    try {
      const { maxMessages } = req.body as { maxMessages?: number };
      const result = await gmailInboxService.syncRecent(req.user!, maxMessages ?? 50);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

const listInboxSchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  unreadOnly: z.coerce.boolean().optional(),
  contactAssocie: z.coerce.number().int().positive().optional(),
});

gmailRouter.get(
  '/inbox/threads',
  validate(listInboxSchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await gmailInboxService.listThreads(req.user!.idUser, req.query as never);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

gmailRouter.get('/inbox/threads/:idThread', async (req, res, next) => {
  try {
    const { idThread } = req.params;
    const result = await gmailInboxService.getThread(idThread, req.user!);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

gmailRouter.post('/inbox/threads/:idThread/read', async (req, res, next) => {
  try {
    const { idThread } = req.params;
    const { lu } = req.body as { lu?: boolean };
    await gmailInboxService.setThreadRead(idThread, req.user!, lu !== false);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

gmailRouter.get('/inbox/messages/:idMessage', async (req, res, next) => {
  try {
    const { idMessage } = req.params;
    const message = await gmailInboxService.getMessageWithBody(idMessage, req.user!);
    res.json({ message });
  } catch (err) {
    next(err);
  }
});
