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
 * Starts the Google OAuth flow to connect a Gmail account. The sphere
 * (pro/perso) chosen by the user is kept in the session for the callback.
 * A user can repeat this flow to connect several accounts.
 */
integrationsGoogleRouter.get('/connect', authRequired, (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  req.session.oauthSphere = req.query.sphere === 'pro' ? 'pro' : 'perso';
  res.redirect(googleIntegrationService.getConnectUrl(state));
});

/**
 * Google OAuth callback. Creates the Gmail account in email_accounts.
 * The user MUST be authenticated in Cockpit.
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
    const sphere = req.session.oauthSphere ?? 'perso';
    delete req.session.oauthState;
    delete req.session.oauthSphere;

    const userId = req.session.userId;
    if (!userId) {
      throw new UnauthorizedError(
        'Tu dois être connecté à Cockpit pour connecter un compte Gmail.',
      );
    }

    const account = await googleIntegrationService.createGmailAccount(userId, code, sphere);

    await auditService.log({
      type: 'email_account.gmail.connected',
      entiteType: 'email_account',
      entiteId: account.idAccount,
      actorUserId: userId,
      payload: { email: account.email, sphere },
      req,
    });

    res.redirect(`${env.FRONTEND_ORIGIN}/parametres/comptes?gmail=connected`);
  } catch (err) {
    logger.warn({ err }, 'Google OAuth callback failed');
    const reason = err instanceof Error ? encodeURIComponent(err.message) : 'unknown';
    res.redirect(`${env.FRONTEND_ORIGIN}/parametres/comptes?gmail_error=${reason}`);
  }
});
