import { query, queryOne } from '../db/client';
import { encrypt, decrypt } from '../lib/crypto';
import { InternalError } from '../lib/errors';
import type {
  User,
  CreateUserWithPasswordInput,
  UpdateUserInput,
  GoogleTokens,
  StoreGoogleTokensInput,
} from '../domain/user';

const SELECT_USER = `
  SELECT id_user, email, nom_complet, google_sub, role, actif,
         derniere_connexion, date_creation, date_maj
    FROM users
`;

export const userRepository = {
  async findById(id: number): Promise<User | null> {
    return queryOne<User>(`${SELECT_USER} WHERE id_user = $1`, [id]);
  },

  /** Fetch batch — évite le N+1 dans les jobs (cf. alerteTachesRetard). */
  async findByIds(ids: number[]): Promise<User[]> {
    if (ids.length === 0) return [];
    return query<User>(`${SELECT_USER} WHERE id_user = ANY($1::int[])`, [ids]);
  },

  async findByEmail(email: string): Promise<User | null> {
    return queryOne<User>(`${SELECT_USER} WHERE email = $1`, [email]);
  },

  async findByGoogleSub(sub: string): Promise<User | null> {
    return queryOne<User>(`${SELECT_USER} WHERE google_sub = $1`, [sub]);
  },

  async list(): Promise<User[]> {
    return query<User>(`${SELECT_USER} ORDER BY actif DESC, nom_complet ASC`);
  },

  async count(): Promise<number> {
    const row = await queryOne<{ count: string }>(`SELECT COUNT(*)::text AS count FROM users`);
    return row ? Number(row.count) : 0;
  },

  async touchLastLogin(id: number): Promise<void> {
    await query(`UPDATE users SET derniere_connexion = now() WHERE id_user = $1`, [id]);
  },

  async update(id: number, patch: UpdateUserInput): Promise<User | null> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    if (patch.role !== undefined) {
      fields.push(`role = $${i++}`);
      values.push(patch.role);
    }
    if (patch.actif !== undefined) {
      fields.push(`actif = $${i++}`);
      values.push(patch.actif);
    }
    if (patch.nomComplet !== undefined) {
      fields.push(`nom_complet = $${i++}`);
      values.push(patch.nomComplet);
    }
    if (fields.length === 0) {
      return this.findById(id);
    }
    values.push(id);
    return queryOne<User>(
      `UPDATE users SET ${fields.join(', ')} WHERE id_user = $${i} RETURNING
         id_user, email, nom_complet, google_sub, role, actif,
         derniere_connexion, date_creation, date_maj`,
      values,
    );
  },

  // ===========================================================
  // Mot de passe (argon2id) — voir authService pour le hash
  // ===========================================================

  async createUserWithPassword(input: CreateUserWithPasswordInput): Promise<User> {
    const row = await queryOne<User>(
      `INSERT INTO users (email, nom_complet, mot_de_passe_hash, role, actif)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_user, email, nom_complet, google_sub, role, actif,
                 derniere_connexion, date_creation, date_maj`,
      [input.email, input.nomComplet, input.motDePasseHash, input.role, input.actif],
    );
    if (!row) throw new InternalError('Insertion user a échoué');
    return row;
  },

  async getPasswordHash(userId: number): Promise<string | null> {
    const row = await queryOne<{ motDePasseHash: string | null }>(
      `SELECT mot_de_passe_hash FROM users WHERE id_user = $1`,
      [userId],
    );
    return row?.motDePasseHash ?? null;
  },

  async setPasswordHash(userId: number, hash: string): Promise<void> {
    await query(`UPDATE users SET mot_de_passe_hash = $1 WHERE id_user = $2`, [hash, userId]);
  },

  // ===========================================================
  // Google integration (Gmail / Calendar) — découplé du login.
  // Le user lie son compte Google une fois, et on stocke ses tokens.
  // ===========================================================

  async linkGoogleAccount(userId: number, googleSub: string): Promise<void> {
    await query(`UPDATE users SET google_sub = $1 WHERE id_user = $2`, [googleSub, userId]);
  },

  async unlinkGoogleAccount(userId: number): Promise<void> {
    await query(
      `UPDATE users
         SET google_sub = NULL,
             google_refresh_token = NULL,
             google_access_token = NULL,
             google_token_expiry = NULL
       WHERE id_user = $1`,
      [userId],
    );
  },

  async setGoogleTokens(userId: number, tokens: StoreGoogleTokensInput): Promise<void> {
    const sets: string[] = [];
    const values: unknown[] = [];
    let i = 1;
    if (tokens.refreshToken !== undefined) {
      sets.push(`google_refresh_token = $${i++}`);
      values.push(tokens.refreshToken === null ? null : encrypt(tokens.refreshToken));
    }
    if (tokens.accessToken !== undefined) {
      sets.push(`google_access_token = $${i++}`);
      values.push(tokens.accessToken === null ? null : encrypt(tokens.accessToken));
    }
    if (tokens.expiry !== undefined) {
      sets.push(`google_token_expiry = $${i++}`);
      values.push(tokens.expiry);
    }
    if (sets.length === 0) return;
    values.push(userId);
    await query(`UPDATE users SET ${sets.join(', ')} WHERE id_user = $${i}`, values);
  },

  async getGoogleTokens(userId: number): Promise<GoogleTokens> {
    const row = await queryOne<{
      googleRefreshToken: string | null;
      googleAccessToken: string | null;
      googleTokenExpiry: Date | null;
    }>(
      `SELECT google_refresh_token, google_access_token, google_token_expiry
         FROM users
        WHERE id_user = $1`,
      [userId],
    );
    if (!row) {
      return { refreshToken: null, accessToken: null, expiry: null };
    }
    return {
      refreshToken: row.googleRefreshToken ? decrypt(row.googleRefreshToken) : null,
      accessToken: row.googleAccessToken ? decrypt(row.googleAccessToken) : null,
      expiry: row.googleTokenExpiry ?? null,
    };
  },
};
