import { env } from './config/env';
import { logger } from './config/logger';
import { userRepository } from './repositories/userRepository';
import { authService } from './services/authService';

/**
 * Automatically creates the first user (admin) if the users table is empty
 * AND the ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD variables are
 * set. Lets the app start on a fresh VPS without any manual SQL step.
 *
 * Security: once the first admin exists, remove the variables from .env.
 */
export async function bootstrapFirstAdmin(): Promise<void> {
  if (!env.ADMIN_BOOTSTRAP_EMAIL || !env.ADMIN_BOOTSTRAP_PASSWORD) {
    return;
  }

  const userCount = await userRepository.count();
  if (userCount > 0) {
    logger.debug(
      { userCount },
      'Admin bootstrap skipped: the users table is not empty.',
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
    'Bootstrap: first admin created. Log in, then remove ADMIN_BOOTSTRAP_* from .env.',
  );
}
