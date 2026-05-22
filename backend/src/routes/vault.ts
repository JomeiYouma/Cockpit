import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { vaultService } from '../services/vaultService';
import { auditService } from '../services/auditService';

export const vaultRouter = Router();

vaultRouter.use(authRequired);

vaultRouter.get('/status', async (_req, res, next) => {
  try {
    res.json(await vaultService.getStatus());
  } catch (err) {
    next(err);
  }
});

const unlockSchema = z.object({ password: z.string().min(1).max(500) });

/** Déverrouille le coffre. Le mot de passe n'est ni stocké ni journalisé. */
vaultRouter.post('/unlock', validate(unlockSchema, 'body'), async (req, res, next) => {
  try {
    const { password } = req.body as { password: string };
    const status = await vaultService.unlock(password);
    await auditService.log({
      type: 'vault.unlock',
      actorUserId: req.user!.idUser,
      payload: { state: status.state },
      req,
    });
    res.json(status);
  } catch (err) {
    next(err);
  }
});

vaultRouter.post('/lock', async (req, res, next) => {
  try {
    const status = await vaultService.lock();
    await auditService.log({
      type: 'vault.lock',
      actorUserId: req.user!.idUser,
      req,
    });
    res.json(status);
  } catch (err) {
    next(err);
  }
});

vaultRouter.post('/sync', async (_req, res, next) => {
  try {
    await vaultService.sync();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

const listSchema = z.object({ q: z.string().max(200).optional() });

vaultRouter.get('/items', validate(listSchema, 'query'), async (req, res, next) => {
  try {
    const { q } = req.query as { q?: string };
    res.json({ items: await vaultService.listItems(q) });
  } catch (err) {
    next(err);
  }
});

/** Détail d'un item, mot de passe inclus. Audité (sans le secret). */
vaultRouter.get('/items/:id', async (req, res, next) => {
  try {
    const item = await vaultService.getItem(req.params.id);
    await auditService.log({
      type: 'vault.reveal',
      actorUserId: req.user!.idUser,
      payload: { itemId: item.id, name: item.name },
      req,
    });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});
