import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { gmailService } from '../services/gmailService';
import { gmailInboxService } from '../services/gmailInboxService';
import { sendEmailSchema } from '../schemas/gmail';
import { paginationSchema, idParamSchema } from '../schemas/common';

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

// --- Inbox (lecture multi-comptes) ---

const syncSchema = z.object({
  idAccount: z.coerce.number().int().positive().optional(),
  maxMessages: z.coerce.number().int().min(1).max(200).optional(),
});

/** Sync un compte précis (idAccount) ou tous les comptes Gmail du user. */
gmailRouter.post('/inbox/sync', validate(syncSchema, 'body'), async (req, res, next) => {
  try {
    const { idAccount, maxMessages } = req.body as {
      idAccount?: number;
      maxMessages?: number;
    };
    const result =
      idAccount !== undefined
        ? await gmailInboxService.syncAccount(idAccount, req.user!, maxMessages ?? 50)
        : await gmailInboxService.syncAll(req.user!, maxMessages ?? 50);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const listInboxSchema = paginationSchema.extend({
  idAccount: z.coerce.number().int().positive().optional(),
  sphere: z.enum(['pro', 'perso']).optional(),
  categorie: z.enum(['inbox', 'newsletter', 'spam', 'autre']).optional(),
  q: z.string().max(200).optional(),
  unreadOnly: z.coerce.boolean().optional(),
  contactAssocie: z.coerce.number().int().positive().optional(),
});

gmailRouter.get(
  '/inbox/threads',
  validate(listInboxSchema, 'query'),
  async (req, res, next) => {
    try {
      const result = await gmailInboxService.listThreads(
        req.user!.idUser,
        req.query as never,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

const unreadCountsSchema = z.object({
  idAccount: z.coerce.number().int().positive().optional(),
  sphere: z.enum(['pro', 'perso']).optional(),
});

gmailRouter.get(
  '/inbox/unread-counts',
  validate(unreadCountsSchema, 'query'),
  async (req, res, next) => {
    try {
      const counts = await gmailInboxService.countUnreadByCategorie(
        req.user!.idUser,
        req.query as never,
      );
      res.json({ counts });
    } catch (err) {
      next(err);
    }
  },
);

gmailRouter.get(
  '/inbox/threads/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const result = await gmailInboxService.getThread(id, req.user!);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

gmailRouter.post(
  '/inbox/threads/:id/read',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const { lu } = req.body as { lu?: boolean };
      await gmailInboxService.setThreadRead(id, req.user!, lu !== false);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

gmailRouter.get(
  '/inbox/messages/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const message = await gmailInboxService.getMessageWithBody(id, req.user!);
      res.json({ message });
    } catch (err) {
      next(err);
    }
  },
);
