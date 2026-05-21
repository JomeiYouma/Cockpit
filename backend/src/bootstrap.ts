import { env } from './config/env';
import { logger } from './config/logger';
import { userRepository } from './repositories/userRepository';
import { authService } from './services/authService';

/**
 * Crée automatiquement le premier user (admin) si la table users est vide
 * ET que les variables ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD sont
 * définies. Permet de mettre l'app en marche sur un VPS frais sans étape
 * manuelle SQL.
 *
 * Sécurité : une fois le premier admin créé, retirer les variables du .env.
 */
export async function bootstrapFirstAdmin(): Promise<void> {
  if (!env.ADMIN_BOOTSTRAP_EMAIL || !env.ADMIN_BOOTSTRAP_PASSWORD) {
    return;
  }

  const userCount = await userRepository.count();
  if (userCount > 0) {
    logger.debug(
      { userCount },
      'Bootstrap admin ignoré : la table users est non vide.',
    );
    return;
  }

  const email = env.ADMIN_BOOTSTRAP_EMAIL.trim().toLowerCase();
  const nomComplet = env.ADMIN_BOOTSTRAP_NAME?.trim() || email.split('@')[0];

  const user = await authService.createUser({
    email,
    nomComplet,
    motDePasse: env.ADMIN_BOOTSTRAP_PASSWORD,
    role: 'admin',
    actif: true,
  });

  logger.warn(
    { userId: user.idUser, email },
    'Bootstrap : premier admin créé. Connecte-toi puis retire ADMIN_BOOTSTRAP_* du .env.',
  );
}
