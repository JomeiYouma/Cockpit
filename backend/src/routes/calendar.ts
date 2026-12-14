import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate, parsed } from '../middleware/validate';
import { googleCalendarService } from '../services/googleCalendarService';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { ForbiddenError, NotFoundError } from '../lib/errors';

export const calendarRouter = Router();

calendarRouter.use(authRequired);

const upcomingSchema = z.object({
  maxResults: z.coerce.number().int().min(1).max(100).optional(),
});

calendarRouter.get(
  '/upcoming',
  validate(upcomingSchema, 'query'),
  async (req, res, next) => {
    try {
      const { maxResults } = parsed(req, upcomingSchema, 'query');
      const events = await googleCalendarService.listUpcoming(req.user!, maxResults ?? 25);
      res.json({ events });
    } catch (err) {
      next(err);
    }
  },
);

const rangeSchema = z.object({
  timeMin: z.string().datetime({ offset: true }),
  timeMax: z.string().datetime({ offset: true }),
});

calendarRouter.get('/range', validate(rangeSchema, 'query'), async (req, res, next) => {
  try {
    const { timeMin, timeMax } = parsed(req, rangeSchema, 'query');
    const events = await googleCalendarService.listRange(req.user!, timeMin, timeMax);
    res.json({ events });
  } catch (err) {
    next(err);
  }
});

const syncSchema = z.object({
  idAccount: z.coerce.number().int().positive().optional(),
});

/**
 * Forces a sync of the Google Calendar cache. Without a parameter: syncs all
 * of the user's Google accounts. Otherwise only the given account (ownership
 * checked). The regular cron job covers the general case; this endpoint is
 * useful right after connecting an account, or for debugging.
 */
calendarRouter.post('/sync', validate(syncSchema, 'body'), async (req, res, next) => {
  try {
    const { idAccount } = parsed(req, syncSchema);
    if (idAccount !== undefined) {
      const acc = await emailAccountRepository.findOwned(idAccount, req.user!.idUser);
      if (!acc) throw new NotFoundError('Compte mail introuvable');
      if (acc.provider !== 'gmail') {
        throw new ForbiddenError("Ce compte n'est pas un compte Gmail.");
      }
      const r = await googleCalendarService.syncAccount(idAccount);
      res.json({ comptes: 1, ...r });
      return;
    }

    const accounts = await emailAccountRepository.listGmailByUser(req.user!.idUser);
    let upserted = 0;
    let deleted = 0;
    let failed = 0;
    for (const acc of accounts) {
      try {
        const r = await googleCalendarService.syncAccount(acc.idAccount);
        upserted += r.upserted;
        deleted += r.deleted;
      } catch {
        failed += 1;
      }
    }
    res.json({ comptes: accounts.length, upserted, deleted, failed });
  } catch (err) {
    next(err);
  }
});
