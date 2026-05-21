import { Router } from 'express';
import { z } from 'zod';
import { authService } from '../services/authService';
import { auditService } from '../services/auditService';
import { userRepository } from '../repositories/userRepository';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  motDePasse: z.string().min(1),
});

const changePasswordSchema = z.object({
  motDePasseActuel: z.string().min(1),
  nouveauMotDePasse: z.string().min(12, 'Mot de passe trop court (12 caractères minimum)'),
});

authRouter.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { email, motDePasse } = req.body as z.infer<typeof loginSchema>;
    const user = await authService.login({ email, motDePasse });

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => (err ? reject(err) : resolve()));
    });
    req.session.userId = user.idUser;

    await userRepository.touchLastLogin(user.idUser);
    await auditService.log({
      type: 'auth.login',
      entiteType: 'user',
      entiteId: user.idUser,
      actorUserId: user.idUser,
      req,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authRequired, (req, res) => {
  res.json({ user: req.user });
});

authRouter.post('/logout', authRequired, async (req, res, next) => {
  try {
    const userId = req.user!.idUser;
    await auditService.log({
      type: 'auth.logout',
      entiteType: 'user',
      entiteId: userId,
      actorUserId: userId,
      req,
    });
    req.session.destroy((err) => {
      if (err) {
        next(err);
        return;
      }
      res.clearCookie('cockpit.sid');
      res.status(204).end();
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post(
  '/change-password',
  authRequired,
  validate(changePasswordSchema),
  async (req, res, next) => {
    try {
      const { motDePasseActuel, nouveauMotDePasse } = req.body as z.infer<
        typeof changePasswordSchema
      >;
      const userId = req.user!.idUser;
      await authService.changePassword({ userId, motDePasseActuel, nouveauMotDePasse });
      await auditService.log({
        type: 'auth.password_changed',
        entiteType: 'user',
        entiteId: userId,
        actorUserId: userId,
        req,
      });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
