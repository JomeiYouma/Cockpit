import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { validate } from '../middleware/validate';
import { gmailService } from '../services/gmailService';
import { sendEmailSchema } from '../schemas/gmail';

export const gmailRouter = Router();

gmailRouter.use(authRequired);
gmailRouter.use(requireWriteAccess);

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
