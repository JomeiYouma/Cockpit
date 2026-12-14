import argon2 from 'argon2';
import { userRepository } from '../repositories/userRepository';
import { UnauthorizedError, ValidationError } from '../lib/errors';
import { logger } from '../config/logger';
import type { User, RoleUser } from '../domain/user';

// argon2id parameters aligned with OWASP (May 2024):
// time=3, memory=64 MiB, parallelism=4. Costs ~100 ms on a recent machine.
const ARGON_OPTS: argon2.Options = {
  type: argon2.argon2id,
  timeCost: 3,
  memoryCost: 65_536,
  parallelism: 4,
};

interface LoginInput {
  email: string;
  motDePasse: string;
}

interface ChangePasswordInput {
  userId: number;
  motDePasseActuel: string;
  nouveauMotDePasse: string;
}

interface CreateUserInput {
  email: string;
  nomComplet: string;
  motDePasse: string;
  role: RoleUser;
  actif: boolean;
}

export const authService = {
  async hashPassword(plain: string): Promise<string> {
    return argon2.hash(plain, ARGON_OPTS);
  },

  async verifyPassword(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch (err) {
      logger.warn({ err }, 'argon2 verify failed (corrupted hash?)');
      return false;
    }
  },

  /**
   * Creates a user with a password. Used by the bootstrap and (later) by the
   * admin to invite other users.
   */
  async createUser(input: CreateUserInput): Promise<User> {
    if (input.motDePasse.length < 12) {
      throw new ValidationError('Mot de passe trop court (12 caractères minimum)');
    }
    const email = input.email.trim().toLowerCase();
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new ValidationError(`Un compte existe déjà pour ${email}`);
    }
    const hash = await this.hashPassword(input.motDePasse);
    return userRepository.createUserWithPassword({
      email,
      nomComplet: input.nomComplet.trim(),
      motDePasseHash: hash,
      role: input.role,
      actif: input.actif,
    });
  },

  /**
   * Authenticates a user by e-mail + password. Returns the user if valid,
   * otherwise throws UnauthorizedError (generic message so as not to reveal
   * whether an account exists).
   */
  async login(input: LoginInput): Promise<User> {
    const email = input.email.trim().toLowerCase();
    const user = await userRepository.findByEmail(email);
    if (!user || !user.actif) {
      // Light timing-attack defence: hash a dummy value even when the user
      // does not exist, so the request duration does not vary too much.
      await argon2.hash('dummy-not-a-real-password', ARGON_OPTS).catch(() => undefined);
      throw new UnauthorizedError('Email ou mot de passe invalide');
    }
    const hash = await userRepository.getPasswordHash(user.idUser);
    if (!hash) {
      logger.warn({ userId: user.idUser }, 'User without a password (legacy account?)');
      throw new UnauthorizedError('Email ou mot de passe invalide');
    }
    const ok = await this.verifyPassword(hash, input.motDePasse);
    if (!ok) {
      throw new UnauthorizedError('Email ou mot de passe invalide');
    }
    return user;
  },

  async changePassword(input: ChangePasswordInput): Promise<void> {
    if (input.nouveauMotDePasse.length < 12) {
      throw new ValidationError('Nouveau mot de passe trop court (12 caractères minimum)');
    }
    const currentHash = await userRepository.getPasswordHash(input.userId);
    if (!currentHash) {
      throw new UnauthorizedError('Aucun mot de passe actuel défini');
    }
    const ok = await this.verifyPassword(currentHash, input.motDePasseActuel);
    if (!ok) {
      throw new UnauthorizedError('Mot de passe actuel incorrect');
    }
    const newHash = await this.hashPassword(input.nouveauMotDePasse);
    await userRepository.setPasswordHash(input.userId, newHash);
  },
};
