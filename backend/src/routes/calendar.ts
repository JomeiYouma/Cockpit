import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { googleCalendarService } from '../services/googleCalendarService';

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
      const { maxResults } = req.query as unknown as { maxResults?: number };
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
    const { timeMin, timeMax } = req.query as unknown as {
      timeMin: string;
      timeMax: string;
    };
    const events = await googleCalendarService.listRange(req.user!, timeMin, timeMax);
    res.json({ events });
  } catch (err) {
    next(err);
  }
});
