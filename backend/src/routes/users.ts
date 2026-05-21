import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { userRepository } from '../repositories/userRepository';
import { auditService } from '../services/auditService';
import { updateUserSchema, userIdParamSchema } from '../schemas/user';
import { NotFoundError, ForbiddenError } from '../lib/errors';
import type { UpdateUserInput } from '../domain/user';

export const usersRouter = Router();

usersRouter.use(authRequired);

usersRouter.get('/', requireRole('admin'), async (_req, res, next) => {
  try {
    const users = await userRepository.list();
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch(
  '/:id',
  requireRole('admin'),
  validate(userIdParamSchema, 'params'),
  validate(updateUserSchema, 'body'),
  async (req, res, next) => {
    try {
      const { id } = req.params as unknown as { id: number };
      const patch = req.body as UpdateUserInput;

      if (req.user!.idUser === id && patch.role && patch.role !== 'admin') {
        throw new ForbiddenError("Vous ne pouvez pas vous retirer le rôle admin vous-même");
      }
      if (req.user!.idUser === id && patch.actif === false) {
        throw new ForbiddenError("Vous ne pouvez pas désactiver votre propre compte");
      }

      const before = await userRepository.findById(id);
      if (!before) throw new NotFoundError('Utilisateur introuvable');

      const updated = await userRepository.update(id, patch);
      if (!updated) throw new NotFoundError('Utilisateur introuvable');

      await auditService.log({
        type: 'user.update',
        entiteType: 'user',
        entiteId: id,
        actorUserId: req.user!.idUser,
        payload: { before, patch, after: updated },
        req,
      });

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  },
);
