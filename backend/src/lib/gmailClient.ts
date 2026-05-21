import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env';
import { userRepository } from '../repositories/userRepository';
import { ForbiddenError } from './errors';
import { logger } from '../config/logger';

/**
 * Renvoie un OAuth2Client Google authentifié au nom d'un utilisateur du CRM.
 * Récupère son refresh_token chiffré en DB, et auto-rafraîchit l'access_token
 * (et le re-stocke en DB) à chaque rotation.
 */
export async function getOAuth2ClientForUser(userId: number): Promise<OAuth2Client> {
  const tokens = await userRepository.getGoogleTokens(userId);
  if (!tokens.refreshToken) {
    throw new ForbiddenError(
      "Aucun refresh_token Gmail stocké pour cet utilisateur. Veuillez vous reconnecter via Google pour autoriser l'envoi.",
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

  // Quand googleapis rafraîchit le token, on le persiste pour la prochaine fois.
  client.on('tokens', (newTokens) => {
    void userRepository
      .setGoogleTokens(userId, {
        accessToken: newTokens.access_token ?? undefined,
        expiry: newTokens.expiry_date ? new Date(newTokens.expiry_date) : undefined,
        ...(newTokens.refresh_token ? { refreshToken: newTokens.refresh_token } : {}),
      })
      .catch((err) => logger.error({ err, userId }, 'Échec persistance tokens rafraîchis'));
  });

  return client;
}
