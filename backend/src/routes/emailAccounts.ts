import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { auditService } from '../services/auditService';
import { NotFoundError } from '../lib/errors';
import { idParamSchema } from '../schemas/common';

export const emailAccountsRouter = Router();

emailAccountsRouter.use(authRequired);

/** Liste les comptes mail connectés du user. */
emailAccountsRouter.get('/', async (req, res, next) => {
  try {
    const accounts = await emailAccountRepository.listByUser(req.user!.idUser);
    res.json({ accounts });
  } catch (err) {
    next(err);
  }
});

const updateSchema = z.object({
  sphere: z.enum(['pro', 'perso']),
});

/** Met à jour la sphère (pro/perso) d'un compte. */
emailAccountsRouter.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const owned = await emailAccountRepository.findOwned(id, req.user!.idUser);
      if (!owned) throw new NotFoundError('Compte mail introuvable');

      const { sphere } = req.body as { sphere: 'pro' | 'perso' };
      const updated = await emailAccountRepository.updateSphere(id, sphere);

      await auditService.log({
        type: 'email_account.update',
        entiteType: 'email_account',
        entiteId: id,
        actorUserId: req.user!.idUser,
        payload: { sphere },
        req,
      });
      res.json({ account: updated });
    } catch (err) {
      next(err);
    }
  },
);

/** Déconnecte un compte mail (supprime le compte + ses threads/messages en cascade). */
emailAccountsRouter.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const owned = await emailAccountRepository.findOwned(id, req.user!.idUser);
      if (!owned) throw new NotFoundError('Compte mail introuvable');

      await emailAccountRepository.delete(id);
      await auditService.log({
        type: 'email_account.delete',
        entiteType: 'email_account',
        entiteId: id,
        actorUserId: req.user!.idUser,
        payload: { email: owned.email },
        req,
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
