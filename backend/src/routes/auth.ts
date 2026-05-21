import { Router } from 'express';
import crypto from 'node:crypto';
import { authService } from '../services/authService';
import { auditService } from '../services/auditService';
import { userRepository } from '../repositories/userRepository';
import { authRequired } from '../middleware/authRequired';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { UnauthorizedError } from '../lib/errors';

export const authRouter = Router();

authRouter.get('/google', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(authService.getAuthUrl(state));
});

authRouter.get('/google/callback', async (req, res) => {
  try {
    const { code, state, error } = req.query;
    if (error) {
      throw new UnauthorizedError(`Échec OAuth Google: ${String(error)}`);
    }
    if (typeof code !== 'string' || typeof state !== 'string') {
      throw new UnauthorizedError('Paramètres OAuth manquants');
    }
    if (!req.session.oauthState || state !== req.session.oauthState) {
      throw new UnauthorizedError('State OAuth invalide');
    }
    delete req.session.oauthState;

    const { user, tokens } = await authService.loginFromGoogle(code);

    await userRepository.setGoogleTokens(user.idUser, {
      refreshToken: tokens.refresh_token ?? undefined,
      accessToken: tokens.access_token ?? undefined,
      expiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
    });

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
      payload: { hasRefreshToken: !!tokens.refresh_token },
      req,
    });

    res.redirect(env.FRONTEND_ORIGIN);
  } catch (err) {
    logger.warn({ err }, 'Échec callback OAuth Google');
    const reason = err instanceof Error ? encodeURIComponent(err.message) : 'unknown';
    res.redirect(`${env.FRONTEND_ORIGIN}/login?error=${reason}`);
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
      res.clearCookie('crm.sid');
      res.status(204).end();
    });
  } catch (err) {
    next(err);
  }
});
