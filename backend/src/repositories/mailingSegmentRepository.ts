import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  MailingSegment,
  CreateMailingSegmentInput,
  UpdateMailingSegmentInput,
  ListMailingSegmentsFilters,
} from '../domain/mailingSegment';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_segment, nom_segment, type_segment, projet_associe,
  sendy_list_id, description, actif
`;

export const mailingSegmentRepository = {
  async findById(id: number): Promise<MailingSegment | null> {
    return queryOne<MailingSegment>(
      `SELECT ${COLS} FROM mailing_segments WHERE id_segment = $1`,
      [id],
    );
  },

  async list(filters: ListMailingSegmentsFilters): Promise<PaginatedResult<MailingSegment>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.actif !== 'all') {
      where.push(`actif = $${i++}`);
      params.push(filters.actif);
    }
    if (filters.projetAssocie !== undefined) {
      where.push(`projet_associe = $${i++}`);
      params.push(filters.projetAssocie);
    }
    if (filters.q) {
      where.push(`(nom_segment ILIKE $${i} OR description ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM mailing_segments ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<MailingSegment>(
      `SELECT ${COLS} FROM mailing_segments ${whereSql}
        ORDER BY nom_segment ASC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateMailingSegmentInput): Promise<MailingSegment> {
    try {
      const row = await queryOne<MailingSegment>(
        `INSERT INTO mailing_segments
           (nom_segment, type_segment, projet_associe, sendy_list_id, description)
         VALUES ($1, $2::type_segment, $3, $4, $5)
         RETURNING ${COLS}`,
        [
          input.nomSegment,
          input.typeSegment ?? null,
          input.projetAssocie ?? null,
          input.sendyListId,
          input.description ?? null,
        ],
      );
      if (!row) throw new Error('INSERT mailing_segment a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(
    id: number,
    patch: UpdateMailingSegmentInput,
  ): Promise<MailingSegment | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
      nomSegment: { col: 'nom_segment' },
      typeSegment: { col: 'type_segment', cast: 'type_segment' },
      projetAssocie: { col: 'projet_associe' },
      sendyListId: { col: 'sendy_list_id' },
      description: { col: 'description' },
      actif: { col: 'actif' },
    };
    const sets: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    for (const [k, def] of Object.entries(fieldMap)) {
      if (k in patch) {
        const cast = def.cast ? `::${def.cast}` : '';
        sets.push(`${def.col} = $${i++}${cast}`);
        params.push((patch as Record<string, unknown>)[k]);
      }
    }
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    try {
      return await queryOne<MailingSegment>(
        `UPDATE mailing_segments SET ${sets.join(', ')}
          WHERE id_segment = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },
};
