import { google } from 'googleapis';
import type { Credentials } from 'google-auth-library';
import { env } from '../config/env';
import { ForbiddenError, UnauthorizedError } from '../lib/errors';
import { logger } from '../config/logger';
import { userRepository } from '../repositories/userRepository';
import type { User } from '../domain/user';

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
];

interface GoogleProfile {
  sub: string;
  email: string;
  name: string;
}

export interface LoginResult {
  user: User;
  tokens: Credentials;
}

export const authService = {
  /**
   * URL de consentement Google. On force `prompt=consent` pour s'assurer
   * que Google renvoie un refresh_token (sinon il ne le donne qu'au tout
   * premier consent, et on n'a pas de garantie de l'avoir stocké).
   */
  getAuthUrl(state: string): string {
    return oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state,
      prompt: 'consent',
      include_granted_scopes: true,
    });
  },

  async verifyIdToken(idToken: string): Promise<GoogleProfile> {
    const ticket = await oauth2Client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      throw new UnauthorizedError('Profil Google invalide');
    }
    return {
      sub: payload.sub,
      email: payload.email.toLowerCase(),
      name: payload.name ?? payload.email,
    };
  },

  /**
   * Échange le code OAuth → tokens, vérifie l'id_token, applique la politique
   * d'autorisation, upsert l'utilisateur. Renvoie les tokens pour stockage chiffré.
   */
  async loginFromGoogle(code: string): Promise<LoginResult> {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.id_token) {
      throw new UnauthorizedError("id_token manquant dans la réponse Google");
    }
    const profile = await this.verifyIdToken(tokens.id_token);

    if (env.ALLOWED_EMAIL_DOMAINS.length > 0) {
      const domain = profile.email.split('@')[1]?.toLowerCase();
      if (!domain || !env.ALLOWED_EMAIL_DOMAINS.includes(domain)) {
        logger.warn({ email: profile.email }, 'Tentative login depuis domaine non autorisé');
        throw new ForbiddenError("Domaine email non autorisé pour ce CRM");
      }
    }

    // Politique d'accès :
    //   - Premier utilisateur (aucun admin en DB) → admin + actif
    //   - Tous les suivants nouveaux comptes → lecteur + inactif
    //     (un admin doit les activer manuellement, puis les promouvoir si besoin)
    //   - Les comptes existants gardent leur rôle/état (mise à jour des champs profil seulement)
    const adminExists = await userRepository.adminExists();
    const isBootstrap = !adminExists;

    const user = await userRepository.upsertFromGoogle({
      googleSub: profile.sub,
      email: profile.email,
      nomComplet: profile.name,
      initialRole: isBootstrap ? 'admin' : 'lecteur',
      initialActif: isBootstrap,
    });

    if (!user.actif) {
      throw new ForbiddenError(
        "Compte en attente d'activation par un admin. Ton compte est créé, reviens plus tard.",
      );
    }

    return { user, tokens };
  },
};
