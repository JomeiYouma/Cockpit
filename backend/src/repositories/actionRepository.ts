import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Action,
  CreateActionInput,
  UpdateActionInput,
  ListActionsFilters,
} from '../domain/action';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_action, titre_action, description_action, type_action, statut_action,
  priorite, contact_associe, organisation_associee, projet_associe,
  interaction_source, responsable, date_echeance, date_realisation,
  commentaire_cloture, custom_data, date_creation
`;

export const actionRepository = {
  async findById(id: number): Promise<Action | null> {
    return queryOne<Action>(`SELECT ${COLS} FROM actions WHERE id_action = $1`, [id]);
  },

  async list(filters: ListActionsFilters): Promise<PaginatedResult<Action>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.statutAction) {
      where.push(`statut_action = $${i++}`);
      params.push(filters.statutAction);
    }
    if (filters.typeAction) {
      where.push(`type_action = $${i++}`);
      params.push(filters.typeAction);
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
      where.push(`date_echeance < CURRENT_DATE AND statut_action IN ('a_faire', 'en_cours')`);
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
      where.push(`(titre_action ILIKE $${i} OR description_action ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM actions ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Action>(
      `SELECT ${COLS} FROM actions ${whereSql}
        ORDER BY date_echeance ASC NULLS LAST, priorite DESC NULLS LAST, date_creation DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateActionInput): Promise<Action> {
    try {
      const row = await queryOne<Action>(
        `INSERT INTO actions
           (titre_action, description_action, type_action, statut_action,
            priorite, contact_associe, organisation_associee, projet_associe,
            interaction_source, responsable, date_echeance, date_realisation,
            commentaire_cloture, custom_data)
         VALUES ($1, $2, $3::type_action, COALESCE($4::statut_action, 'a_faire'), $5::priorite, $6, $7, $8, $9, $10, $11, $12, $13, COALESCE($14::jsonb, '{}'::jsonb))
         RETURNING ${COLS}`,
        [
          input.titreAction,
          input.descriptionAction ?? null,
          input.typeAction,
          input.statutAction ?? null,
          input.priorite ?? null,
          input.contactAssocie ?? null,
          input.organisationAssociee ?? null,
          input.projetAssocie ?? null,
          input.interactionSource ?? null,
          input.responsable ?? null,
          input.dateEcheance ?? null,
          input.dateRealisation ?? null,
          input.commentaireCloture ?? null,
          input.customData ? JSON.stringify(input.customData) : null,
        ],
      );
      if (!row) throw new Error('INSERT action a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateActionInput): Promise<Action | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
      titreAction: { col: 'titre_action' },
      descriptionAction: { col: 'description_action' },
      typeAction: { col: 'type_action', cast: 'type_action' },
      statutAction: { col: 'statut_action', cast: 'statut_action' },
      priorite: { col: 'priorite', cast: 'priorite' },
      contactAssocie: { col: 'contact_associe' },
      organisationAssociee: { col: 'organisation_associee' },
      projetAssocie: { col: 'projet_associe' },
      interactionSource: { col: 'interaction_source' },
      responsable: { col: 'responsable' },
      dateEcheance: { col: 'date_echeance' },
      dateRealisation: { col: 'date_realisation' },
      commentaireCloture: { col: 'commentaire_cloture' },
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
    if ('customData' in patch) {
      sets.push(`custom_data = $${i++}::jsonb`);
      params.push(JSON.stringify(patch.customData ?? {}));
    }
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    try {
      return await queryOne<Action>(
        `UPDATE actions SET ${sets.join(', ')}
          WHERE id_action = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_action: number }>(
      `DELETE FROM actions WHERE id_action = $1 RETURNING id_action`,
      [id],
    );
    return row !== null;
  },
};
