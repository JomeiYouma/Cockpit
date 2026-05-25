import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import { InternalError } from '../lib/errors';
import type {
  Note,
  CreateNoteInput,
  UpdateNoteInput,
  ListNotesFilters,
} from '../domain/note';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_note, id_user, titre, contenu_markdown, tags, contact_associe,
  organisation_associee, projet_associe, tache_associee, actif,
  date_creation, date_maj
`;

export const noteRepository = {
  async findById(id: number): Promise<Note | null> {
    return queryOne<Note>(`SELECT ${COLS} FROM notes WHERE id_note = $1`, [id]);
  },

  async list(filters: ListNotesFilters): Promise<PaginatedResult<Note>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.actif !== 'all') {
      where.push(`actif = $${i++}`);
      params.push(filters.actif ?? true);
    }
    if (filters.contactAssocie !== undefined) {
      where.push(`contact_associe = $${i++}`);
      params.push(filters.contactAssocie);
    }
    if (filters.organisationAssociee !== undefined) {
      where.push(`organisation_associee = $${i++}`);
      params.push(filters.organisationAssociee);
    }
    if (filters.projetAssocie !== undefined) {
      where.push(`projet_associe = $${i++}`);
      params.push(filters.projetAssocie);
    }
    if (filters.tacheAssociee !== undefined) {
      where.push(`tache_associee = $${i++}`);
      params.push(filters.tacheAssociee);
    }
    if (filters.q) {
      where.push(`(titre ILIKE $${i} OR contenu_markdown ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM notes ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Note>(
      `SELECT ${COLS} FROM notes ${whereSql}
        ORDER BY date_maj DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateNoteInput): Promise<Note> {
    try {
      const row = await queryOne<Note>(
        `INSERT INTO notes
           (id_user, titre, contenu_markdown, tags, contact_associe,
            organisation_associee, projet_associe, tache_associee)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8)
         RETURNING ${COLS}`,
        [
          input.idUser,
          input.titre,
          input.contenuMarkdown ?? '',
          JSON.stringify(input.tags ?? []),
          input.contactAssocie ?? null,
          input.organisationAssociee ?? null,
          input.projetAssocie ?? null,
          input.tacheAssociee ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT note a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateNoteInput): Promise<Note | null> {
    const fieldMap: Record<string, string> = {
      titre: 'titre',
      contenuMarkdown: 'contenu_markdown',
      contactAssocie: 'contact_associe',
      organisationAssociee: 'organisation_associee',
      projetAssocie: 'projet_associe',
      tacheAssociee: 'tache_associee',
      actif: 'actif',
    };
    const sets: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    for (const [k, col] of Object.entries(fieldMap)) {
      if (k in patch) {
        sets.push(`${col} = $${i++}`);
        params.push((patch as Record<string, unknown>)[k]);
      }
    }
    if ('tags' in patch) {
      sets.push(`tags = $${i++}::jsonb`);
      params.push(JSON.stringify(patch.tags ?? []));
    }
    if (sets.length === 0) return this.findById(id);
    sets.push(`date_maj = now()`);
    params.push(id);
    try {
      return await queryOne<Note>(
        `UPDATE notes SET ${sets.join(', ')}
          WHERE id_note = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_note: number }>(
      `DELETE FROM notes WHERE id_note = $1 RETURNING id_note`,
      [id],
    );
    return row !== null;
  },
};
