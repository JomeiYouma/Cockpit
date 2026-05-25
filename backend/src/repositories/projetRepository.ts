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
  Projet,
  CreateProjetInput,
  UpdateProjetInput,
  ListProjetsFilters,
} from '../domain/projet';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_projet, nom_projet, code_projet, type_projet, description_courte,
  responsable_interne, co_responsable, phase_projet, priorite,
  date_debut, date_fin, publics_cibles, lien_dossier,
  actif, date_creation, date_maj
`;

export const projetRepository = {
  async findById(id: number): Promise<Projet | null> {
    return queryOne<Projet>(`SELECT ${COLS} FROM projets WHERE id_projet = $1`, [id]);
  },

  async findByCode(code: string): Promise<Projet | null> {
    return queryOne<Projet>(`SELECT ${COLS} FROM projets WHERE code_projet = $1`, [code]);
  },

  async list(filters: ListProjetsFilters): Promise<PaginatedResult<Projet>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.actif !== 'all') {
      where.push(`actif = $${i++}`);
      params.push(filters.actif);
    }
    if (filters.q) {
      where.push(`(nom_projet ILIKE $${i} OR code_projet ILIKE $${i} OR description_courte ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM projets ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Projet>(
      `SELECT ${COLS} FROM projets ${whereSql}
        ORDER BY nom_projet ASC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateProjetInput): Promise<Projet> {
    try {
      const row = await queryOne<Projet>(
        `INSERT INTO projets
           (nom_projet, code_projet, type_projet, description_courte,
            responsable_interne, co_responsable, phase_projet, priorite,
            date_debut, date_fin, publics_cibles, lien_dossier)
         VALUES ($1, $2, $3, $4, $5, $6, $7::phase_projet, $8::priorite, $9, $10, $11, $12)
         RETURNING ${COLS}`,
        [
          input.nomProjet,
          input.codeProjet,
          input.typeProjet ?? null,
          input.descriptionCourte ?? null,
          input.responsableInterne ?? null,
          input.coResponsable ?? null,
          input.phaseProjet ?? null,
          input.priorite ?? null,
          input.dateDebut ?? null,
          input.dateFin ?? null,
          input.publicsCibles ?? null,
          input.lienDossier ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT projet a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateProjetInput): Promise<Projet | null> {
    const fieldMap: FieldMap = {
      nomProjet: { col: 'nom_projet' },
      typeProjet: { col: 'type_projet' },
      descriptionCourte: { col: 'description_courte' },
      responsableInterne: { col: 'responsable_interne' },
      coResponsable: { col: 'co_responsable' },
      phaseProjet: { col: 'phase_projet', cast: 'phase_projet' },
      priorite: { col: 'priorite', cast: 'priorite' },
      dateDebut: { col: 'date_debut' },
      dateFin: { col: 'date_fin' },
      publicsCibles: { col: 'publics_cibles' },
      lienDossier: { col: 'lien_dossier' },
      actif: { col: 'actif' },
    };
    const result = await dynamicUpdate<Projet>({
      table: 'projets',
      idColumn: 'id_projet',
      id,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(id) : result;
  },
};
