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
  ContactProjet,
  ContactProjetWithContact,
  ContactProjetWithProjet,
  AttachContactProjetInput,
  UpdateContactProjetInput,
} from '../domain/contactProjet';

const COLS = `
  id_contact_projet, contact, projet, role_dans_projet,
  niveau_interet, statut_lien, notes, date_creation
`;

export const contactProjetRepository = {
  async findById(id: number): Promise<ContactProjet | null> {
    return queryOne<ContactProjet>(
      `SELECT ${COLS} FROM contacts_projets WHERE id_contact_projet = $1`,
      [id],
    );
  },

  /** Liste les contacts rattachés à un projet, avec un résumé du contact embarqué. */
  async listByProjet(projetId: number): Promise<ContactProjetWithContact[]> {
    return query<ContactProjetWithContact>(
      `SELECT
         cp.id_contact_projet  AS "idContactProjet",
         cp.role_dans_projet   AS "roleDansProjet",
         cp.niveau_interet     AS "niveauInteret",
         cp.statut_lien        AS "statutLien",
         cp.notes              AS "notes",
         cp.date_creation      AS "dateCreation",
         json_build_object(
           'idContact', c.id_contact,
           'prenom', c.prenom,
           'nom', c.nom,
           'nomComplet', c.nom_complet,
           'emailPrincipal', c.email_principal,
           'fonction', c.fonction,
           'organisationPrincipale', c.organisation_principale,
           'statutContact', c.statut_contact,
           'actif', c.actif
         ) AS contact
       FROM contacts_projets cp
       JOIN contacts c ON c.id_contact = cp.contact
      WHERE cp.projet = $1
      ORDER BY cp.date_creation DESC`,
      [projetId],
    );
  },

  /** Liste les projets auxquels un contact est rattaché, avec un résumé du projet embarqué. */
  async listByContact(contactId: number): Promise<ContactProjetWithProjet[]> {
    return query<ContactProjetWithProjet>(
      `SELECT
         cp.id_contact_projet AS "idContactProjet",
         cp.role_dans_projet  AS "roleDansProjet",
         cp.niveau_interet    AS "niveauInteret",
         cp.statut_lien       AS "statutLien",
         cp.notes             AS "notes",
         cp.date_creation     AS "dateCreation",
         json_build_object(
           'idProjet', p.id_projet,
           'nomProjet', p.nom_projet,
           'codeProjet', p.code_projet,
           'actif', p.actif
         ) AS projet
       FROM contacts_projets cp
       JOIN projets p ON p.id_projet = cp.projet
      WHERE cp.contact = $1
      ORDER BY p.nom_projet ASC`,
      [contactId],
    );
  },

  async insert(projetId: number, input: AttachContactProjetInput): Promise<ContactProjet> {
    try {
      const row = await queryOne<ContactProjet>(
        `INSERT INTO contacts_projets
           (contact, projet, role_dans_projet, niveau_interet, statut_lien, notes)
         VALUES ($1, $2, $3, $4::niveau_interet, $5::statut_lien_contact_projet, $6)
         RETURNING ${COLS}`,
        [
          input.contact,
          projetId,
          input.roleDansProjet ?? null,
          input.niveauInteret ?? null,
          input.statutLien ?? null,
          input.notes ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT contacts_projets a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(linkId: number, patch: UpdateContactProjetInput): Promise<ContactProjet | null> {
    const fieldMap: FieldMap = {
      roleDansProjet: { col: 'role_dans_projet', cast: 'role_contact_projet' },
      niveauInteret: { col: 'niveau_interet', cast: 'niveau_interet' },
      statutLien: { col: 'statut_lien', cast: 'statut_lien_contact_projet' },
      notes: { col: 'notes' },
    };
    const result = await dynamicUpdate<ContactProjet>({
      table: 'contacts_projets',
      idColumn: 'id_contact_projet',
      id: linkId,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(linkId) : result;
  },

  async delete(linkId: number): Promise<boolean> {
    const result = await queryOne<{ id_contact_projet: number }>(
      `DELETE FROM contacts_projets WHERE id_contact_projet = $1 RETURNING id_contact_projet`,
      [linkId],
    );
    return result !== null;
  },

  /**
   * Crée le lien contact↔projet s'il n'existe pas déjà (sans rôle ni notes).
   * Idempotent. Renvoie true si un nouveau lien a été créé.
   */
  async ensureLink(
    contactId: number,
    projetId: number,
    client?: PoolClient,
  ): Promise<boolean> {
    const existing = await queryOne(
      `SELECT 1 FROM contacts_projets WHERE contact = $1 AND projet = $2 LIMIT 1`,
      [contactId, projetId],
      client,
    );
    if (existing) return false;
    await queryOne(
      `INSERT INTO contacts_projets (contact, projet) VALUES ($1, $2)`,
      [contactId, projetId],
      client,
    );
    return true;
  },
};
