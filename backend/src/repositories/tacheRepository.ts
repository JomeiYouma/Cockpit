import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Tache,
  CreateTacheInput,
  UpdateTacheInput,
  ListTachesFilters,
} from '../domain/tache';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_tache, titre_tache, description, checklist, type_tache, statut_tache,
  priorite, parent_tache, contact_associe, organisation_associee, projet_associe,
  interaction_source, responsable, date_echeance, date_realisation,
  commentaire_cloture, recurrence, date_creation
`;

export const tacheRepository = {
  async findById(id: number): Promise<Tache | null> {
    return queryOne<Tache>(`SELECT ${COLS} FROM taches WHERE id_tache = $1`, [id]);
  },

  async list(filters: ListTachesFilters): Promise<PaginatedResult<Tache>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.statutTache) {
      where.push(`statut_tache = $${i++}`);
      params.push(filters.statutTache);
    }
    if (filters.typeTache) {
      where.push(`type_tache = $${i++}`);
      params.push(filters.typeTache);
    }
    if (filters.parentTache === 0) {
      where.push(`parent_tache IS NULL`);
    } else if (filters.parentTache !== undefined && filters.parentTache !== null) {
      where.push(`parent_tache = $${i++}`);
      params.push(filters.parentTache);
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
    if (filters.responsable !== undefined) {
      where.push(`responsable = $${i++}`);
      params.push(filters.responsable);
    }
    if (filters.enRetard) {
      where.push(`date_echeance < CURRENT_DATE AND statut_tache IN ('a_faire', 'en_cours')`);
    }
    if (filters.echeanceDu) {
      where.push(`date_echeance >= $${i++}`);
      params.push(filters.echeanceDu);
    }
    if (filters.echeanceAu) {
      where.push(`date_echeance <= $${i++}`);
      params.push(filters.echeanceAu);
    }
    if (filters.q) {
      where.push(`(titre_tache ILIKE $${i} OR description ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM taches ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Tache>(
      `SELECT ${COLS} FROM taches ${whereSql}
        ORDER BY date_echeance ASC NULLS LAST, priorite DESC NULLS LAST, date_creation DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateTacheInput): Promise<Tache> {
    try {
      const row = await queryOne<Tache>(
        `INSERT INTO taches
           (titre_tache, description, checklist, type_tache, statut_tache,
            priorite, parent_tache, contact_associe, organisation_associee, projet_associe,
            interaction_source, responsable, date_echeance, date_realisation,
            commentaire_cloture, recurrence)
         VALUES ($1, $2, $3, COALESCE($4::type_tache, 'autre'), COALESCE($5::statut_tache, 'a_faire'),
                 $6::priorite, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING ${COLS}`,
        [
          input.titreTache,
          input.description ?? null,
          input.checklist ?? null,
          input.typeTache ?? null,
          input.statutTache ?? null,
          input.priorite ?? null,
          input.parentTache ?? null,
          input.contactAssocie ?? null,
          input.organisationAssociee ?? null,
          input.projetAssocie ?? null,
          input.interactionSource ?? null,
          input.responsable ?? null,
          input.dateEcheance ?? null,
          input.dateRealisation ?? null,
          input.commentaireCloture ?? null,
          input.recurrence ?? null,
        ],
      );
      if (!row) throw new Error('INSERT tache a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateTacheInput): Promise<Tache | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
      titreTache: { col: 'titre_tache' },
      description: { col: 'description' },
      checklist: { col: 'checklist' },
      typeTache: { col: 'type_tache', cast: 'type_tache' },
      statutTache: { col: 'statut_tache', cast: 'statut_tache' },
      priorite: { col: 'priorite', cast: 'priorite' },
      parentTache: { col: 'parent_tache' },
      contactAssocie: { col: 'contact_associe' },
      organisationAssociee: { col: 'organisation_associee' },
      projetAssocie: { col: 'projet_associe' },
      interactionSource: { col: 'interaction_source' },
      responsable: { col: 'responsable' },
      dateEcheance: { col: 'date_echeance' },
      dateRealisation: { col: 'date_realisation' },
      commentaireCloture: { col: 'commentaire_cloture' },
      recurrence: { col: 'recurrence' },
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
      return await queryOne<Tache>(
        `UPDATE taches SET ${sets.join(', ')}
          WHERE id_tache = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_tache: number }>(
      `DELETE FROM taches WHERE id_tache = $1 RETURNING id_tache`,
      [id],
    );
    return row !== null;
  },
};
