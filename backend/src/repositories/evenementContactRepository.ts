import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  EvenementContact,
  EvenementContactWithContact,
  EvenementContactWithEvenement,
  AttachEvenementContactInput,
  UpdateEvenementContactInput,
} from '../domain/evenementContact';

const COLS = `
  id_evenement_contact, evenement, contact, role, notes, date_creation
`;

export const evenementContactRepository = {
  async findById(id: number): Promise<EvenementContact | null> {
    return queryOne<EvenementContact>(
      `SELECT ${COLS} FROM evenement_contact WHERE id_evenement_contact = $1`,
      [id],
    );
  },

  async listByContact(contactId: number): Promise<EvenementContactWithEvenement[]> {
    return query<EvenementContactWithEvenement>(
      `SELECT
         ec.id_evenement_contact AS "idEvenementContact",
         ec.role                 AS "role",
         ec.notes                AS "notes",
         ec.date_creation        AS "dateCreation",
         json_build_object(
           'idEvenement', e.id_evenement,
           'nomEvenement', e.nom_evenement,
           'typeEvenement', e.type_evenement,
           'dateDebut', e.date_debut,
           'dateFin', e.date_fin,
           'lieu', e.lieu,
           'ville', e.ville
         ) AS evenement
       FROM evenement_contact ec
       JOIN evenements e ON e.id_evenement = ec.evenement
      WHERE ec.contact = $1
      ORDER BY e.date_debut DESC NULLS LAST, e.nom_evenement ASC`,
      [contactId],
    );
  },

  async listByEvenement(evenementId: number): Promise<EvenementContactWithContact[]> {
    return query<EvenementContactWithContact>(
      `SELECT
         ec.id_evenement_contact AS "idEvenementContact",
         ec.role                 AS "role",
         ec.notes                AS "notes",
         ec.date_creation        AS "dateCreation",
         json_build_object(
           'idContact', c.id_contact,
           'prenom', c.prenom,
           'nom', c.nom,
           'nomComplet', c.nom_complet,
           'emailPrincipal', c.email_principal,
           'fonction', c.fonction,
           'categorie', c.categorie,
           'sousCategorie', c.sous_categorie,
           'actif', c.actif
         ) AS contact
       FROM evenement_contact ec
       JOIN contacts c ON c.id_contact = ec.contact
      WHERE ec.evenement = $1
      ORDER BY c.nom_complet ASC`,
      [evenementId],
    );
  },

  async insert(
    evenementId: number,
    input: AttachEvenementContactInput,
  ): Promise<EvenementContact> {
    try {
      const row = await queryOne<EvenementContact>(
        `INSERT INTO evenement_contact (evenement, contact, role, notes)
         VALUES ($1, $2, $3, $4)
         RETURNING ${COLS}`,
        [evenementId, input.contact, input.role ?? null, input.notes ?? null],
      );
      if (!row) throw new Error('INSERT evenement_contact a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(
    linkId: number,
    patch: UpdateEvenementContactInput,
  ): Promise<EvenementContact | null> {
    const fieldMap: Record<string, string> = {
      role: 'role',
      notes: 'notes',
    };
    const sets: string[] = [];
    const params: unknown[] = [];
    let i = 1;
    for (const [k, col] of Object.entries(fieldMap)) {
      if (k in patch) {
        sets.push(`${col} = $${i++}`);
        params.push((patch as Record<string, unknown>)[k]);
      }
    }
    if (sets.length === 0) return this.findById(linkId);
    params.push(linkId);
    try {
      return await queryOne<EvenementContact>(
        `UPDATE evenement_contact SET ${sets.join(', ')}
          WHERE id_evenement_contact = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(linkId: number): Promise<boolean> {
    const row = await queryOne<{ id_evenement_contact: number }>(
      `DELETE FROM evenement_contact WHERE id_evenement_contact = $1 RETURNING id_evenement_contact`,
      [linkId],
    );
    return row !== null;
  },
};
