import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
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
  date_debut, date_fin, publics_cibles, documents_reference, lien_dossier,
  actif, custom_data, date_creation, date_maj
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
            date_debut, date_fin, publics_cibles, documents_reference, lien_dossier, custom_data)
         VALUES ($1, $2, $3, $4, $5, $6, $7::phase_projet, $8::priorite, $9, $10, $11, $12, $13, COALESCE($14::jsonb, '{}'::jsonb))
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
          input.documentsReference ?? null,
          input.lienDossier ?? null,
          input.customData ? JSON.stringify(input.customData) : null,
        ],
      );
      if (!row) throw new Error('INSERT projet a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateProjetInput): Promise<Projet | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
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
      documentsReference: { col: 'documents_reference' },
      lienDossier: { col: 'lien_dossier' },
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
    if ('customData' in patch) {
      sets.push(`custom_data = $${i++}::jsonb`);
      params.push(JSON.stringify(patch.customData ?? {}));
    }
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    try {
      return await queryOne<Projet>(
        `UPDATE projets SET ${sets.join(', ')}
          WHERE id_projet = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },
};
