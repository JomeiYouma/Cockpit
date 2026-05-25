import { google } from 'googleapis';
import type { Credentials } from 'google-auth-library';
import { env } from '../config/env';
import { emailAccountRepository } from '../repositories/emailAccountRepository';
import { googleCalendarService } from './googleCalendarService';
import { ValidationError } from '../lib/errors';
import { logger } from '../config/logger';
import type { EmailAccount, EmailSphere } from '../domain/emailAccount';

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

/**
 * Service d'intégration Google : connexion de comptes Gmail à Cockpit.
 * Chaque connexion crée (ou met à jour) une ligne email_accounts — un user
 * peut connecter plusieurs comptes Gmail.
 */
export const googleIntegrationService = {
  /**
   * URL de consentement Google. `select_account` laisse l'utilisateur choisir
   * QUEL compte Google connecter (essentiel pour le multi-comptes).
   */
  getConnectUrl(state: string): string {
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state,
      prompt: 'select_account consent',
      include_granted_scopes: true,
    });
  },

  async exchangeCode(
    code: string,
  ): Promise<{ tokens: Credentials; profile: GoogleProfile }> {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.id_token) {
      throw new ValidationError('id_token manquant dans la réponse Google');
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
   * Échange le code OAuth et crée/met à jour le compte Gmail correspondant
   * pour l'utilisateur Cockpit courant.
   */
  async createGmailAccount(
    userId: number,
    code: string,
    sphere: EmailSphere,
  ): Promise<EmailAccount> {
    const { tokens, profile } = await this.exchangeCode(code);

    const account = await emailAccountRepository.upsertGmailAccount({
      idUser: userId,
      email: profile.email,
      displayName: profile.name,
      googleSub: profile.sub,
      sphere,
      accessToken: tokens.access_token ?? undefined,
      refreshToken: tokens.refresh_token ?? undefined,
      expiry: tokens.expiry_date ? new Date(tokens.expiry_date) : undefined,
    });

    logger.info(
      { userId, idAccount: account.idAccount, email: profile.email },
      'Compte Gmail connecté',
    );

    // Cold-start du cache Calendar en fire-and-forget : sans ça, le user voit
    // un calendrier vide jusqu'au prochain tick du cron (5 min).
    void googleCalendarService.syncAccount(account.idAccount).catch((err) =>
      logger.warn(
        { err, idAccount: account.idAccount },
        'Cold-start syncAccount calendar échoué (cron reprendra)',
      ),
    );

    return account;
  },
};
