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
  Evenement,
  CreateEvenementInput,
  UpdateEvenementInput,
  ListEvenementsFilters,
} from '../domain/evenement';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_evenement, nom_evenement, type_evenement, date_debut, date_fin,
  lieu, ville, organisateur, projet_principal, objectif,
  bilan_rapide, nombre_contacts_generes, date_creation
`;

export const evenementRepository = {
  async findById(id: number): Promise<Evenement | null> {
    return queryOne<Evenement>(`SELECT ${COLS} FROM evenements WHERE id_evenement = $1`, [id]);
  },

  async list(filters: ListEvenementsFilters): Promise<PaginatedResult<Evenement>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.projetPrincipal !== undefined) {
      where.push(`projet_principal = $${i++}`);
      params.push(filters.projetPrincipal);
    }
    if (filters.ville) {
      where.push(`lower(ville) = lower($${i++})`);
      params.push(filters.ville);
    }
    if (filters.dateDebutDu) {
      where.push(`date_debut >= $${i++}`);
      params.push(filters.dateDebutDu);
    }
    if (filters.dateDebutAu) {
      where.push(`date_debut <= $${i++}`);
      params.push(filters.dateDebutAu);
    }
    if (filters.q) {
      where.push(`(nom_evenement ILIKE $${i} OR lieu ILIKE $${i} OR organisateur ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM evenements ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const orderSql =
      filters.ordre === 'date_asc'
        ? 'date_debut ASC NULLS LAST, date_creation DESC'
        : 'date_debut DESC NULLS LAST, date_creation DESC';

    const items = await query<Evenement>(
      `SELECT ${COLS} FROM evenements ${whereSql}
        ORDER BY ${orderSql}
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateEvenementInput): Promise<Evenement> {
    try {
      const row = await queryOne<Evenement>(
        `INSERT INTO evenements
           (nom_evenement, type_evenement, date_debut, date_fin,
            lieu, ville, organisateur, projet_principal, objectif,
            bilan_rapide, nombre_contacts_generes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, 0))
         RETURNING ${COLS}`,
        [
          input.nomEvenement,
          input.typeEvenement ?? null,
          input.dateDebut ?? null,
          input.dateFin ?? null,
          input.lieu ?? null,
          input.ville ?? null,
          input.organisateur ?? null,
          input.projetPrincipal ?? null,
          input.objectif ?? null,
          input.bilanRapide ?? null,
          input.nombreContactsGeneres ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT evenement a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateEvenementInput): Promise<Evenement | null> {
    const fieldMap: FieldMap = {
      nomEvenement: { col: 'nom_evenement' },
      typeEvenement: { col: 'type_evenement' },
      dateDebut: { col: 'date_debut' },
      dateFin: { col: 'date_fin' },
      lieu: { col: 'lieu' },
      ville: { col: 'ville' },
      organisateur: { col: 'organisateur' },
      projetPrincipal: { col: 'projet_principal' },
      objectif: { col: 'objectif' },
      bilanRapide: { col: 'bilan_rapide' },
      nombreContactsGeneres: { col: 'nombre_contacts_generes' },
    };
    const result = await dynamicUpdate<Evenement>({
      table: 'evenements',
      idColumn: 'id_evenement',
      id,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(id) : result;
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_evenement: number }>(
      `DELETE FROM evenements WHERE id_evenement = $1 RETURNING id_evenement`,
      [id],
    );
    return row !== null;
  },

  /**
   * Recalcule `nombre_contacts_generes` depuis la table jonction. Appelé
   * après attach/detach d'un contact — préférable à un incrémentation
   * manuelle (tolère les états désynchronisés, idempotent).
   */
  async recountContactsGeneres(evenementId: number): Promise<void> {
    await queryOne(
      `UPDATE evenements
          SET nombre_contacts_generes = (
            SELECT COUNT(*)::int FROM evenement_contact WHERE evenement = $1
          )
        WHERE id_evenement = $1`,
      [evenementId],
    );
  },
};
