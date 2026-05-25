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
  Contact,
  CreateContactInput,
  UpdateContactInput,
  ListContactsFilters,
} from '../domain/contact';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_contact, prenom, nom, nom_complet, categorie, sous_categorie,
  email_principal, email_secondaire,
  telephone, fonction, organisation_principale, statut_contact,
  niveau_relation, source_initiale,
  consentement_mailing, date_consentement, origine_consentement,
  notes_generales, dernier_contact_date, prochaine_action_date,
  actif, date_creation, date_maj
`;

export const contactRepository = {
  async findById(id: number): Promise<Contact | null> {
    return queryOne<Contact>(`SELECT ${COLS} FROM contacts WHERE id_contact = $1`, [id]);
  },

  async findByEmail(email: string): Promise<Contact | null> {
    return queryOne<Contact>(
      `SELECT ${COLS} FROM contacts WHERE email_principal = $1`,
      [email],
    );
  },

  /**
   * Batch lookup par email. Évite le N+1 dans les jobs de sync (Gmail/IMAP)
   * où on traite des centaines de messages avec autant d'expéditeurs
   * distincts à résoudre.
   */
  async findByEmails(emails: string[]): Promise<Contact[]> {
    if (emails.length === 0) return [];
    return query<Contact>(
      `SELECT ${COLS} FROM contacts WHERE email_principal = ANY($1::citext[])`,
      [emails],
    );
  },

  async findDuplicates(
    email: string | null | undefined,
    nom: string | null | undefined,
    organisationId: number | null | undefined,
  ): Promise<Contact[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (email) {
      where.push(`email_principal = $${i++}`);
      params.push(email);
    }
    if (nom && organisationId) {
      where.push(`(lower(nom) = lower($${i}) AND organisation_principale = $${i + 1})`);
      params.push(nom, organisationId);
      i += 2;
    }

    if (where.length === 0) return [];

    return query<Contact>(
      `SELECT ${COLS} FROM contacts WHERE ${where.join(' OR ')}`,
      params,
    );
  },

  async list(filters: ListContactsFilters): Promise<PaginatedResult<Contact>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.actif !== 'all') {
      where.push(`actif = $${i++}`);
      params.push(filters.actif);
    }
    if (filters.categorie) {
      where.push(`categorie = $${i++}`);
      params.push(filters.categorie);
    }
    if (filters.statutContact) {
      where.push(`statut_contact = $${i++}`);
      params.push(filters.statutContact);
    }
    if (filters.organisationPrincipale !== undefined) {
      where.push(`organisation_principale = $${i++}`);
      params.push(filters.organisationPrincipale);
    }
    if (filters.consentementMailing !== undefined) {
      where.push(`consentement_mailing = $${i++}`);
      params.push(filters.consentementMailing);
    }
    if (filters.q) {
      where.push(
        `(prenom ILIKE $${i} OR nom ILIKE $${i} OR nom_complet ILIKE $${i} OR email_principal ILIKE $${i})`,
      );
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM contacts ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Contact>(
      `SELECT ${COLS} FROM contacts ${whereSql}
        ORDER BY date_maj DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateContactInput): Promise<Contact> {
    try {
      const row = await queryOne<Contact>(
        `INSERT INTO contacts
           (prenom, nom, categorie, sous_categorie, email_principal, email_secondaire,
            telephone, fonction, organisation_principale, statut_contact, niveau_relation,
            source_initiale, consentement_mailing, date_consentement,
            origine_consentement, notes_generales, dernier_contact_date, prochaine_action_date)
         VALUES ($1, $2, COALESCE($3::categorie_contact, 'pro'), $4, $5, $6, $7, $8, $9,
                 COALESCE($10::statut_contact, 'a_qualifier'), $11::niveau_relation,
                 $12, COALESCE($13, FALSE), $14, $15, $16, $17, $18)
         RETURNING ${COLS}`,
        [
          input.prenom ?? null,
          input.nom ?? null,
          input.categorie ?? null,
          input.sousCategorie ?? null,
          input.emailPrincipal ?? null,
          input.emailSecondaire ?? null,
          input.telephone ?? null,
          input.fonction ?? null,
          input.organisationPrincipale ?? null,
          input.statutContact ?? null,
          input.niveauRelation ?? null,
          input.sourceInitiale ?? null,
          input.consentementMailing ?? null,
          input.dateConsentement ?? null,
          input.origineConsentement ?? null,
          input.notesGenerales ?? null,
          input.dernierContactDate ?? null,
          input.prochaineActionDate ?? null,
        ],
      );
      if (!row) throw new InternalError('INSERT contact a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateContactInput): Promise<Contact | null> {
    const fieldMap: FieldMap = {
      prenom: { col: 'prenom' },
      nom: { col: 'nom' },
      categorie: { col: 'categorie', cast: 'categorie_contact' },
      sousCategorie: { col: 'sous_categorie' },
      emailPrincipal: { col: 'email_principal' },
      emailSecondaire: { col: 'email_secondaire' },
      telephone: { col: 'telephone' },
      fonction: { col: 'fonction' },
      organisationPrincipale: { col: 'organisation_principale' },
      statutContact: { col: 'statut_contact', cast: 'statut_contact' },
      niveauRelation: { col: 'niveau_relation', cast: 'niveau_relation' },
      sourceInitiale: { col: 'source_initiale' },
      consentementMailing: { col: 'consentement_mailing' },
      dateConsentement: { col: 'date_consentement' },
      origineConsentement: { col: 'origine_consentement' },
      notesGenerales: { col: 'notes_generales' },
      dernierContactDate: { col: 'dernier_contact_date' },
      prochaineActionDate: { col: 'prochaine_action_date' },
      actif: { col: 'actif' },
    };
    const result = await dynamicUpdate<Contact>({
      table: 'contacts',
      idColumn: 'id_contact',
      id,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(id) : result;
  },

  /**
   * Attribue `organisationPrincipale` au contact **uniquement** si elle est
   * encore nulle. Utilisé par les effets de bord d'une interaction pour ne
   * jamais écraser une orga explicitement définie par l'utilisateur.
   * Renvoie true si la mise à jour a effectivement eu lieu.
   */
  async setOrganisationIfNull(
    contactId: number,
    organisationId: number,
    client?: PoolClient,
  ): Promise<boolean> {
    const row = await queryOne<{ id_contact: number }>(
      `UPDATE contacts
          SET organisation_principale = $1
        WHERE id_contact = $2
          AND organisation_principale IS NULL
        RETURNING id_contact`,
      [organisationId, contactId],
      client,
    );
    return row !== null;
  },

  /**
   * Met à jour `dernier_contact_date` au plus récent entre l'existant et la
   * date fournie. Appelé après chaque interaction enregistrée pour garder le
   * champ à jour sans écraser des suivis manuels plus récents.
   */
  async touchDernierContact(
    contactId: number,
    dateIso: string,
    client?: PoolClient,
  ): Promise<void> {
    await queryOne(
      `UPDATE contacts
          SET dernier_contact_date = GREATEST(COALESCE(dernier_contact_date, $1), $1)
        WHERE id_contact = $2`,
      [dateIso, contactId],
      client,
    );
  },
};
