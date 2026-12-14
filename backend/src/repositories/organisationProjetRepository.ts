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
  OrganisationProjet,
  OrganisationProjetWithOrganisation,
  OrganisationProjetWithProjet,
  AttachOrganisationProjetInput,
  UpdateOrganisationProjetInput,
} from '../domain/organisationProjet';

const COLS = `
  id_organisation_projet, organisation, projet, type_relation,
  statut_relation, notes, date_creation
`;

export const organisationProjetRepository = {
  async findById(id: number): Promise<OrganisationProjet | null> {
    return queryOne<OrganisationProjet>(
      `SELECT ${COLS} FROM organisations_projets WHERE id_organisation_projet = $1`,
      [id],
    );
  },

  async listByProjet(projetId: number): Promise<OrganisationProjetWithOrganisation[]> {
    return query<OrganisationProjetWithOrganisation>(
      `SELECT
         op.id_organisation_projet AS "idOrganisationProjet",
         op.type_relation          AS "typeRelation",
         op.statut_relation        AS "statutRelation",
         op.notes                  AS "notes",
         op.date_creation          AS "dateCreation",
         json_build_object(
           'idOrganisation', o.id_organisation,
           'nomOrganisation', o.nom_organisation,
           'typeOrganisation', o.type_organisation,
           'siteWeb', o.site_web,
           'ville', o.ville,
           'pays', o.pays,
           'actif', o.actif
         ) AS organisation
       FROM organisations_projets op
       JOIN organisations o ON o.id_organisation = op.organisation
      WHERE op.projet = $1
      ORDER BY op.date_creation DESC`,
      [projetId],
    );
  },

  async listByOrganisation(orgId: number): Promise<OrganisationProjetWithProjet[]> {
    return query<OrganisationProjetWithProjet>(
      `SELECT
         op.id_organisation_projet AS "idOrganisationProjet",
         op.type_relation          AS "typeRelation",
         op.statut_relation        AS "statutRelation",
         op.notes                  AS "notes",
         op.date_creation          AS "dateCreation",
         json_build_object(
           'idProjet', p.id_projet,
           'nomProjet', p.nom_projet,
           'codeProjet', p.code_projet,
           'actif', p.actif
         ) AS projet
       FROM organisations_projets op
       JOIN projets p ON p.id_projet = op.projet
      WHERE op.organisation = $1
      ORDER BY p.nom_projet ASC`,
      [orgId],
    );
  },

  async insert(
    projetId: number,
    input: AttachOrganisationProjetInput,
  ): Promise<OrganisationProjet> {
    try {
      const row = await queryOne<OrganisationProjet>(
        `INSERT INTO organisations_projets
           (organisation, projet, type_relation, statut_relation, notes)
         VALUES ($1, $2, $3, $4::statut_relation_organisation_projet, $5)
         RETURNING ${COLS}`,
        [
          input.organisation,
          projetId,
          input.typeRelation ?? null,
          input.statutRelation ?? null,
          input.notes ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT organisations_projets a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(
    linkId: number,
    patch: UpdateOrganisationProjetInput,
  ): Promise<OrganisationProjet | null> {
    const fieldMap: FieldMap = {
      typeRelation: { col: 'type_relation', cast: 'type_relation_organisation_projet' },
      statutRelation: { col: 'statut_relation', cast: 'statut_relation_organisation_projet' },
      notes: { col: 'notes' },
    };
    const result = await dynamicUpdate<OrganisationProjet>({
      table: 'organisations_projets',
      idColumn: 'id_organisation_projet',
      id: linkId,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(linkId) : result;
  },

  async delete(linkId: number): Promise<boolean> {
    const result = await queryOne<{ id_organisation_projet: number }>(
      `DELETE FROM organisations_projets
        WHERE id_organisation_projet = $1
        RETURNING id_organisation_projet`,
      [linkId],
    );
    return result !== null;
  },

  /**
   * Creates the organisation↔project link if it does not exist yet (no type,
   * no status). Idempotent. Returns true if a new link was created.
   */
  async ensureLink(
    organisationId: number,
    projetId: number,
    client?: PoolClient,
  ): Promise<boolean> {
    const existing = await queryOne(
      `SELECT 1 FROM organisations_projets
        WHERE organisation = $1 AND projet = $2 LIMIT 1`,
      [organisationId, projetId],
      client,
    );
    if (existing) return false;
    await queryOne(
      `INSERT INTO organisations_projets (organisation, projet) VALUES ($1, $2)`,
      [organisationId, projetId],
      client,
    );
    return true;
  },
};
