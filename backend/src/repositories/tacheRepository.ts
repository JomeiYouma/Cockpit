import type { PoolClient } from 'pg';
import {
  query,
  queryOne,
  dynamicUpdate,
  NO_FIELDS_TO_UPDATE,
  type FieldMap,
} from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import { InternalError } from '../lib/errors';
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

  async insert(input: CreateTacheInput, client?: PoolClient): Promise<Tache> {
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
        client,
      );
      if (!row) throw new InternalError('INSERT tache a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateTacheInput): Promise<Tache | null> {
    const fieldMap: FieldMap = {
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
    const result = await dynamicUpdate<Tache>({
      table: 'taches',
      idColumn: 'id_tache',
      id,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(id) : result;
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_tache: number }>(
      `DELETE FROM taches WHERE id_tache = $1 RETURNING id_tache`,
      [id],
    );
    return row !== null;
  },

  /**
   * Tâches en retard avec contact / projet / responsable joints. Utilisé par
   * le job `alerteTachesRetard` pour construire l'email récap par destinataire.
   */
  async listOverdueWithDetails(): Promise<TacheOverdueDetail[]> {
    return query<TacheOverdueDetail>(
      `SELECT t.id_tache         AS "idTache",
              t.titre_tache      AS "titreTache",
              t.type_tache       AS "typeTache",
              t.date_echeance    AS "dateEcheance",
              t.priorite         AS "priorite",
              t.responsable      AS "responsable",
              u.nom_complet      AS "responsableNomComplet",
              u.email            AS "responsableEmail",
              c.nom_complet      AS "contactNom",
              p.nom_projet       AS "projetNom"
         FROM taches t
         JOIN users u            ON u.id_user = t.responsable
         LEFT JOIN contacts c    ON c.id_contact = t.contact_associe
         LEFT JOIN projets p     ON p.id_projet = t.projet_associe
        WHERE t.statut_tache IN ('a_faire', 'en_cours')
          AND t.date_echeance < CURRENT_DATE
          AND t.responsable IS NOT NULL
          AND u.actif = TRUE
        ORDER BY t.responsable, t.date_echeance ASC`,
    );
  },
};

export interface TacheOverdueDetail {
  idTache: number;
  titreTache: string;
  typeTache: string;
  dateEcheance: string | null;
  priorite: string | null;
  responsable: number;
  responsableNomComplet: string;
  responsableEmail: string;
  contactNom: string | null;
  projetNom: string | null;
}
