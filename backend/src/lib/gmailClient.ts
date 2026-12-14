import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { ForbiddenError, NotFoundError } from './errors';
import { logger } from '../config/logger';

/**
 * Returns an authenticated Google OAuth2Client for a given Gmail account.
 * Loads the account's encrypted refresh_token, and refreshes the access_token
 * automatically (storing it back in the DB) on every rotation.
 */
export async function getOAuth2ClientForAccount(idAccount: number): Promise<OAuth2Client> {
  const account = await emailAccountRepository.findById(idAccount);
  if (!account) throw new NotFoundError('Compte mail introuvable');
  if (account.provider !== 'gmail') {
    throw new ForbiddenError('Ce compte mail n\'est pas un compte Gmail.');
  }

  const tokens = await emailAccountRepository.getGmailTokens(idAccount);
  if (!tokens.refreshToken) {
    throw new ForbiddenError(
      'Aucun refresh_token Gmail pour ce compte. Reconnecte-le via Google.',
    );
  }

  const client = new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_REDIRECT_URI,
  );
  client.setCredentials({
    refresh_token: tokens.refreshToken,
    access_token: tokens.accessToken ?? undefined,
    expiry_date: tokens.expiry?.getTime(),
  });

  // Persist the refreshed tokens for next time.
  client.on('tokens', (newTokens) => {
    void emailAccountRepository
      .updateGmailTokens(idAccount, {
        accessToken: newTokens.access_token ?? undefined,
        expiry: newTokens.expiry_date ? new Date(newTokens.expiry_date) : undefined,
        ...(newTokens.refresh_token ? { refreshToken: newTokens.refresh_token } : {}),
      })
      .catch((err) =>
        logger.error({ err, idAccount }, 'Failed to persist the refreshed Gmail tokens'),
      );
  });

  return client;
}
