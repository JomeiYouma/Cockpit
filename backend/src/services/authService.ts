import argon2 from 'argon2';
import { userRepository } from '../repositories/userRepository';
import { UnauthorizedError, ValidationError } from '../lib/errors';
import { logger } from '../config/logger';
import type { User, RoleUser } from '../domain/user';

// Paramètres argon2id alignés sur OWASP (mai 2024) :
// time=3, memory=64 MiB, parallelism=4. Coût ~100ms sur machine récente.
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
      logger.warn({ err }, 'Échec verify argon2 (hash corrompu ?)');
      return false;
    }
  },

  /**
   * Crée un user avec mot de passe. Utilisé par le bootstrap et (plus tard)
   * par l'admin pour inviter d'autres utilisateurs.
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
   * Authentifie un user par email + mot de passe. Renvoie le user si OK, lève
   * UnauthorizedError sinon (message générique pour ne pas révéler l'existence
   * d'un compte).
   */
  async login(input: LoginInput): Promise<User> {
    const email = input.email.trim().toLowerCase();
    const user = await userRepository.findByEmail(email);
    if (!user || !user.actif) {
      // Petite défense timing-attack : on calcule un hash bidon même si le user
      // n'existe pas, pour que la durée de la requête ne varie pas trop.
      await argon2.hash('dummy-not-a-real-password', ARGON_OPTS).catch(() => undefined);
      throw new UnauthorizedError('Email ou mot de passe invalide');
    }
    const hash = await userRepository.getPasswordHash(user.idUser);
    if (!hash) {
      logger.warn({ userId: user.idUser }, 'User sans mot de passe (compte legacy ?)');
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
