import { Router } from 'express';
import crypto from 'node:crypto';
import { googleIntegrationService } from '../services/googleIntegrationService';
import { auditService } from '../services/auditService';
import { authRequired } from '../middleware/authRequired';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { UnauthorizedError } from '../lib/errors';

export const integrationsGoogleRouter = Router();

/**
 * Initie le flow OAuth Google pour le user courant. Stocke un state random
 * en session pour valider le callback.
 */
integrationsGoogleRouter.get('/connect', authRequired, (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(googleIntegrationService.getConnectUrl(state));
});

/**
 * Callback OAuth Google. Le user DOIT être déjà authentifié dans Cockpit pour
 * pouvoir attacher un compte Google — sinon on refuse.
 */
integrationsGoogleRouter.get('/callback', async (req, res) => {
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

    const userId = req.session.userId;
    if (!userId) {
      throw new UnauthorizedError('Tu dois être connecté à Cockpit pour lier un compte Google.');
    }

    const profile = await googleIntegrationService.connectGoogleAccount(userId, code);

    await auditService.log({
      type: 'integration.google.connected',
      entiteType: 'user',
      entiteId: userId,
      actorUserId: userId,
      payload: { googleEmail: profile.email },
      req,
    });

    res.redirect(`${env.FRONTEND_ORIGIN}/settings/integrations?google=connected`);
  } catch (err) {
    logger.warn({ err }, 'Échec callback OAuth Google (integration)');
    const reason = err instanceof Error ? encodeURIComponent(err.message) : 'unknown';
    res.redirect(`${env.FRONTEND_ORIGIN}/settings/integrations?google_error=${reason}`);
  }
});

integrationsGoogleRouter.get('/status', authRequired, async (req, res, next) => {
  try {
    const status = await googleIntegrationService.getStatus(req.user!.idUser);
    res.json(status);
  } catch (err) {
    next(err);
  }
});

integrationsGoogleRouter.post('/disconnect', authRequired, async (req, res, next) => {
  try {
    const userId = req.user!.idUser;
    await googleIntegrationService.disconnect(userId);
    await auditService.log({
      type: 'integration.google.disconnected',
      entiteType: 'user',
      entiteId: userId,
      actorUserId: userId,
      req,
    });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
