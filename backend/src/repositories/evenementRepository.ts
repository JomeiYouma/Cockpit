import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Evenement,
  CreateEvenementInput,
  UpdateEvenementInput,
  ListEvenementsFilters,
} from '../domain/evenement';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_evenement, nom_evenement, type_evenement, date_debut, date_fin,
  lieu, ville, organisateur, projet_principal, objectif_atelier21,
  documents_a_envoyer, bilan_rapide, nombre_contacts_generes, custom_data, date_creation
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

    const items = await query<Evenement>(
      `SELECT ${COLS} FROM evenements ${whereSql}
        ORDER BY date_debut DESC NULLS LAST, date_creation DESC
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
            lieu, ville, organisateur, projet_principal, objectif_atelier21,
            documents_a_envoyer, bilan_rapide, nombre_contacts_generes, custom_data)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12, 0), COALESCE($13::jsonb, '{}'::jsonb))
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
          input.objectifAtelier21 ?? null,
          input.documentsAEnvoyer ?? null,
          input.bilanRapide ?? null,
          input.nombreContactsGeneres ?? null,
          input.customData ? JSON.stringify(input.customData) : null,
        ],
      );
      if (!row) throw new Error('INSERT evenement a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateEvenementInput): Promise<Evenement | null> {
    const fieldMap: Record<string, string> = {
      nomEvenement: 'nom_evenement',
      typeEvenement: 'type_evenement',
      dateDebut: 'date_debut',
      dateFin: 'date_fin',
      lieu: 'lieu',
      ville: 'ville',
      organisateur: 'organisateur',
      projetPrincipal: 'projet_principal',
      objectifAtelier21: 'objectif_atelier21',
      documentsAEnvoyer: 'documents_a_envoyer',
      bilanRapide: 'bilan_rapide',
      nombreContactsGeneres: 'nombre_contacts_generes',
    };
    const sets: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    for (const [k, sql] of Object.entries(fieldMap)) {
      if (k in patch) {
        sets.push(`${sql} = $${i++}`);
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
      return await queryOne<Evenement>(
        `UPDATE evenements SET ${sets.join(', ')}
          WHERE id_evenement = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_evenement: number }>(
      `DELETE FROM evenements WHERE id_evenement = $1 RETURNING id_evenement`,
      [id],
    );
    return row !== null;
  },
};
