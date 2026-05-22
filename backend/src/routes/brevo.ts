import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireWriteAccess } from '../middleware/requireWriteAccess';
import { brevoService } from '../services/brevoService';
import { auditService } from '../services/auditService';

export const brevoRouter = Router();

brevoRouter.use(authRequired);
brevoRouter.use(requireWriteAccess);

brevoRouter.get('/status', async (_req, res, next) => {
  try {
    res.json(await brevoService.getStatus());
  } catch (err) {
    next(err);
  }
});

brevoRouter.post('/sync', async (req, res, next) => {
  try {
    const result = await brevoService.syncContacts();
    await auditService.log({
      type: 'brevo.sync',
      actorUserId: req.user!.idUser,
      payload: result,
      req,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

brevoRouter.get('/campaigns', async (_req, res, next) => {
  try {
    res.json({ campaigns: await brevoService.listCampaigns() });
  } catch (err) {
    next(err);
  }
});
