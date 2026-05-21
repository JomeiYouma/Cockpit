import { query, queryOne, tx } from '../db/client';
import { rowToCamel } from '../lib/caseConvert';
import { encrypt, decrypt } from '../lib/crypto';
import type {
  User,
  UpsertGoogleUserInput,
  UpdateUserInput,
  RoleUser,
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

  async findByEmail(email: string): Promise<User | null> {
    return queryOne<User>(`${SELECT_USER} WHERE email = $1`, [email]);
  },

  async findByGoogleSub(sub: string): Promise<User | null> {
    return queryOne<User>(`${SELECT_USER} WHERE google_sub = $1`, [sub]);
  },

  async list(): Promise<User[]> {
    return query<User>(`${SELECT_USER} ORDER BY actif DESC, nom_complet ASC`);
  },

  async adminExists(): Promise<boolean> {
    const row = await queryOne(
      `SELECT 1 AS exists FROM users WHERE role = 'admin' AND actif = TRUE LIMIT 1`,
    );
    return row !== null;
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

  async upsertFromGoogle(input: UpsertGoogleUserInput): Promise<User> {
    return tx(async (client) => {
      let result = await client.query(
        `UPDATE users
            SET email = $1,
                nom_complet = $2,
                derniere_connexion = now()
          WHERE google_sub = $3
          RETURNING id_user, email, nom_complet, google_sub, role, actif,
                    derniere_connexion, date_creation, date_maj`,
        [input.email, input.nomComplet, input.googleSub],
      );
      if (result.rows.length > 0) {
        return rowToCamel<User>(result.rows[0]);
      }

      result = await client.query(
        `UPDATE users
            SET google_sub = $1,
                nom_complet = COALESCE(NULLIF(nom_complet, ''), $2),
                derniere_connexion = now()
          WHERE email = $3 AND google_sub IS NULL
          RETURNING id_user, email, nom_complet, google_sub, role, actif,
                    derniere_connexion, date_creation, date_maj`,
        [input.googleSub, input.nomComplet, input.email],
      );
      if (result.rows.length > 0) {
        return rowToCamel<User>(result.rows[0]);
      }

      result = await client.query(
        `INSERT INTO users (email, nom_complet, google_sub, role, actif, derniere_connexion)
         VALUES ($1, $2, $3, $4, $5, now())
         RETURNING id_user, email, nom_complet, google_sub, role, actif,
                   derniere_connexion, date_creation, date_maj`,
        [
          input.email,
          input.nomComplet,
          input.googleSub,
          input.initialRole satisfies RoleUser,
          input.initialActif,
        ],
      );
      return rowToCamel<User>(result.rows[0]);
    });
  },

  // ===========================================================
  // Google tokens : chiffrés en DB (refresh + access)
  // ===========================================================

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
