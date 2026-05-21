import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Organisation,
  CreateOrganisationInput,
  UpdateOrganisationInput,
  ListOrganisationsFilters,
} from '../domain/organisation';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_organisation, nom_organisation, type_organisation, site_web,
  territoire, ville, pays, description,
  referent_interne, notes, actif,
  date_creation, date_maj
`;

function normalizeSiteWeb(siteWeb: string | null | undefined): string | null {
  if (!siteWeb) return null;
  return siteWeb.trim().toLowerCase().replace(/\/+$/, '');
}

export const organisationRepository = {
  async findById(id: number): Promise<Organisation | null> {
    return queryOne<Organisation>(
      `SELECT ${COLS} FROM organisations WHERE id_organisation = $1`,
      [id],
    );
  },

  async findDuplicates(
    nomOrganisation: string,
    siteWeb: string | null,
  ): Promise<Organisation[]> {
    const normalized = normalizeSiteWeb(siteWeb);
    if (normalized) {
      return query<Organisation>(
        `SELECT ${COLS} FROM organisations
          WHERE lower(nom_organisation) = lower($1)
             OR (site_web IS NOT NULL AND regexp_replace(lower(site_web), '/+$', '') = $2)`,
        [nomOrganisation, normalized],
      );
    }
    return query<Organisation>(
      `SELECT ${COLS} FROM organisations
        WHERE lower(nom_organisation) = lower($1)`,
      [nomOrganisation],
    );
  },

  async list(filters: ListOrganisationsFilters): Promise<PaginatedResult<Organisation>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.actif !== 'all') {
      where.push(`actif = $${i++}`);
      params.push(filters.actif);
    }
    if (filters.typeOrganisation) {
      where.push(`type_organisation = $${i++}`);
      params.push(filters.typeOrganisation);
    }
    if (filters.q) {
      where.push(`(nom_organisation ILIKE $${i} OR ville ILIKE $${i} OR description ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM organisations ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Organisation>(
      `SELECT ${COLS} FROM organisations ${whereSql}
        ORDER BY date_maj DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateOrganisationInput): Promise<Organisation> {
    try {
      const row = await queryOne<Organisation>(
        `INSERT INTO organisations
           (nom_organisation, type_organisation, site_web, territoire, ville, pays,
            description, referent_interne, notes)
         VALUES ($1, $2::type_organisation, $3, $4, $5, $6, $7, $8, $9)
         RETURNING ${COLS}`,
        [
          input.nomOrganisation,
          input.typeOrganisation ?? null,
          input.siteWeb ?? null,
          input.territoire ?? null,
          input.ville ?? null,
          input.pays ?? null,
          input.description ?? null,
          input.referentInterne ?? null,
          input.notes ?? null,
        ],
      );
      if (!row) throw new Error('INSERT organisation a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateOrganisationInput): Promise<Organisation | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
      nomOrganisation: { col: 'nom_organisation' },
      typeOrganisation: { col: 'type_organisation', cast: 'type_organisation' },
      siteWeb: { col: 'site_web' },
      territoire: { col: 'territoire' },
      ville: { col: 'ville' },
      pays: { col: 'pays' },
      description: { col: 'description' },
      referentInterne: { col: 'referent_interne' },
      notes: { col: 'notes' },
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
    if (sets.length === 0) {
      return this.findById(id);
    }
    params.push(id);
    try {
      return await queryOne<Organisation>(
        `UPDATE organisations SET ${sets.join(', ')}
          WHERE id_organisation = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },
};
