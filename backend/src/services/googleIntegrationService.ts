import { google } from 'googleapis';
import type { Credentials } from 'google-auth-library';
import { env } from '../config/env';
import { userRepository } from '../repositories/userRepository';
import { UnauthorizedError, ValidationError } from '../lib/errors';
import { logger } from '../config/logger';

const oauth2Client = new google.auth.OAuth2(
  env.GOOGLE_CLIENT_ID,
  env.GOOGLE_CLIENT_SECRET,
  env.GOOGLE_REDIRECT_URI,
);

const SCOPES = [
  'openid',
  'profile',
  'email',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/calendar.readonly',
];

interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

export interface GoogleIntegrationStatus {
  connected: boolean;
  email: string | null;
  hasRefreshToken: boolean;
  expiresAt: Date | null;
}

/**
 * Service d'intégration Google découplé de l'auth utilisateur. Le user se
 * connecte d'abord à Cockpit avec son login/mdp, puis peut connecter son compte
 * Google pour activer Gmail/Calendar.
 */
export const googleIntegrationService = {
  getConnectUrl(state: string): string {
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state,
      prompt: 'consent',
      include_granted_scopes: true,
    });
  },

  async exchangeCode(code: string): Promise<{ tokens: Credentials; profile: GoogleProfile }> {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.id_token) {
      throw new ValidationError("id_token manquant dans la réponse Google");
    }
    const ticket = await oauth2Client.verifyIdToken({
      idToken: tokens.id_token,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      throw new ValidationError('Profil Google invalide');
    }
    return {
      tokens,
      profile: {
        sub: payload.sub,
        email: payload.email.toLowerCase(),
        name: payload.name ?? payload.email,
      },
    };
  },

  /**
   * Lie le compte Google à l'utilisateur Cockpit courant et stocke les tokens.
   * Refuse si le google_sub est déjà rattaché à un AUTRE user (anti-vol d'identité).
   */
  async connectGoogleAccount(userId: number, code: string): Promise<GoogleProfile> {
    const { tokens, profile } = await this.exchangeCode(code);

    const existing = await userRepository.findByGoogleSub(profile.sub);
    if (existing && existing.idUser !== userId) {
      throw new UnauthorizedError(
        'Ce compte Google est déjà lié à un autre utilisateur de Cockpit.',
      );
    }

    await userRepository.linkGoogleAccount(userId, profile.sub);
    await userRepository.setGoogleTokens(userId, {
      refreshToken: tokens.refresh_token ?? undefined,
      accessToken: tokens.access_token ?? undefined,
      expiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
    });

    logger.info({ userId, googleSub: profile.sub }, 'Compte Google lié au user');
    return profile;
  },

  async getStatus(userId: number): Promise<GoogleIntegrationStatus> {
    const user = await userRepository.findById(userId);
    if (!user) return { connected: false, email: null, hasRefreshToken: false, expiresAt: null };
    const tokens = await userRepository.getGoogleTokens(userId);
    return {
      connected: !!user.googleSub,
      email: user.googleSub ? user.email : null,
      hasRefreshToken: !!tokens.refreshToken,
      expiresAt: tokens.expiry,
    };
  },

  async disconnect(userId: number): Promise<void> {
    await userRepository.unlinkGoogleAccount(userId);
    logger.info({ userId }, 'Compte Google délié du user');
  },
};
