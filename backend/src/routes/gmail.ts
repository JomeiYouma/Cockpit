import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate, parsed } from '../middleware/validate';
import { gmailService } from '../services/gmailService';
import { inboxService } from '../services/inboxService';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { notificationRepository } from '../repositories/notificationRepository';
import { NotFoundError } from '../lib/errors';
import { logger } from '../config/logger';
import { sendEmailSchema } from '../schemas/gmail';
import { paginationSchema, idParamSchema } from '../schemas/common';

export const gmailRouter = Router();

gmailRouter.use(authRequired);
gmailRouter.use(requireWriteAccess);

// --- Sending / drafts ---

gmailRouter.post('/send', validate(sendEmailSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, sendEmailSchema);
    const result = await gmailService.send(input, req.user!, req);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

gmailRouter.post('/draft', validate(sendEmailSchema, 'body'), async (req, res, next) => {
  try {
    const input = parsed(req, sendEmailSchema);
    const result = await gmailService.draft(input, req.user!, req);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// --- Inbox (multi-account reading) ---

const syncSchema = z.object({
  idAccount: z.coerce.number().int().positive().optional(),
  maxMessages: z.coerce.number().int().min(1).max(200).optional(),
});

/** Syncs a given account (idAccount) or all of the user's Gmail accounts. */
gmailRouter.post('/inbox/sync', validate(syncSchema, 'body'), async (req, res, next) => {
  try {
    const { idAccount, maxMessages } = parsed(req, syncSchema);
    const result =
      idAccount !== undefined
        ? await inboxService.syncAccount(idAccount, req.user!, maxMessages ?? 50)
        : await inboxService.syncAll(req.user!, maxMessages ?? 50);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const syncInitialSchema = z.object({
  idAccount: z.coerce.number().int().positive(),
  maxMessages: z.coerce.number().int().min(50).max(5000).optional(),
});

/**
 * Initial sync (backfill) of an account: pages through a large number of
 * messages in the background. Returns immediately, the sync goes on server-side.
 */
gmailRouter.post(
  '/inbox/sync-initial',
  validate(syncInitialSchema, 'body'),
  async (req, res, next) => {
    try {
      const { idAccount, maxMessages } = parsed(req, syncInitialSchema);
      const user = req.user!;
      // Check ownership before responding.
      const account = await emailAccountRepository.findOwned(idAccount, user.idUser);
      if (!account) throw new NotFoundError('Compte mail introuvable');

      const target = maxMessages ?? 2000;
      // Fire-and-forget: the user gets the response immediately while the sync
      // goes on; a notification (topbar bell) is sent at the end, success or failure.
      void inboxService
        .syncAccount(idAccount, user, target)
        .then(async (r) => {
          logger.info(
            { idAccount, target, synced: r.synced },
            'Initial sync finished',
          );
          await notificationRepository.insert({
            idUser: user.idUser,
            type: 'sync_initial_done',
            titre: `Sync initial terminé — ${account.email}`,
            corps: `${r.synced} message${r.synced > 1 ? 's' : ''} importé${r.synced > 1 ? 's' : ''}.`,
            lien: '/inbox',
          });
        })
        .catch(async (err) => {
          logger.warn({ err, idAccount, target }, 'Initial sync failed');
          await notificationRepository.insert({
            idUser: user.idUser,
            type: 'sync_initial_failed',
            titre: `Sync initial échouée — ${account.email}`,
            corps: err instanceof Error ? err.message : 'Erreur inconnue',
            lien: '/parametres/comptes',
          });
        });

      res.status(202).json({ started: true, maxMessages: target });
    } catch (err) {
      next(err);
    }
  },
);

const listInboxSchema = paginationSchema.extend({
  idAccount: z.coerce.number().int().positive().optional(),
  sphere: z.enum(['pro', 'perso']).optional(),
  categorie: z.enum(['inbox', 'newsletter', 'spam', 'autre']).optional(),
  q: z.string().max(200).optional(),
  // z.coerce.boolean() is a trap: Boolean("false") === true. Query string
  // values are preprocessed explicitly.
  unreadOnly: z
    .preprocess((v) => {
      if (typeof v === 'string') return v === 'true' || v === '1';
      return v;
    }, z.boolean())
    .optional(),
  contactAssocie: z.coerce.number().int().positive().optional(),
});

gmailRouter.get(
  '/inbox/threads',
  validate(listInboxSchema, 'query'),
  async (req, res, next) => {
    try {
      const filters = parsed(req, listInboxSchema, 'query');
      const result = await inboxService.listThreads(req.user!.idUser, filters);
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
      const filters = parsed(req, unreadCountsSchema, 'query');
      const counts = await inboxService.countUnreadByCategorie(req.user!.idUser, filters);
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
      const { id } = parsed(req, idParamSchema, 'params');
      const result = await inboxService.getThread(id, req.user!);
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
      const { id } = parsed(req, idParamSchema, 'params');
      const lu = (req.body as { lu?: boolean }).lu !== false;
      await inboxService.setThreadRead(id, req.user!, lu);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);

/** Moves the thread to the provider's trash (Gmail/IMAP), then deletes it from the Cockpit cache. */
gmailRouter.delete(
  '/inbox/threads/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = parsed(req, idParamSchema, 'params');
      await inboxService.trashThread(id, req.user!);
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
      const { id } = parsed(req, idParamSchema, 'params');
      const message = await inboxService.getMessageWithBody(id, req.user!);
      res.json({ message });
    } catch (err) {
      next(err);
    }
  },
);
