import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Contact,
  CreateContactInput,
  UpdateContactInput,
  ListContactsFilters,
} from '../domain/contact';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_contact, prenom, nom, nom_complet, email_principal, email_secondaire,
  telephone, fonction, organisation_principale, statut_contact,
  niveau_relation, proprietaire_interne, source_initiale,
  consentement_mailing, date_consentement, origine_consentement,
  notes_generales, dernier_contact_date, prochaine_action_date,
  actif, custom_data, date_creation, date_maj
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
    if (filters.statutContact) {
      where.push(`statut_contact = $${i++}`);
      params.push(filters.statutContact);
    }
    if (filters.organisationPrincipale !== undefined) {
      where.push(`organisation_principale = $${i++}`);
      params.push(filters.organisationPrincipale);
    }
    if (filters.proprietaireInterne !== undefined) {
      where.push(`proprietaire_interne = $${i++}`);
      params.push(filters.proprietaireInterne);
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
           (prenom, nom, email_principal, email_secondaire, telephone, fonction,
            organisation_principale, statut_contact, niveau_relation, proprietaire_interne,
            source_initiale, consentement_mailing, date_consentement, origine_consentement,
            notes_generales, dernier_contact_date, prochaine_action_date, custom_data)
         VALUES ($1, $2, $3, $4, $5, $6, $7,
                 COALESCE($8::statut_contact, 'nouveau'), $9::niveau_relation, $10,
                 $11, COALESCE($12, FALSE), $13, $14, $15, $16, $17,
                 COALESCE($18::jsonb, '{}'::jsonb))
         RETURNING ${COLS}`,
        [
          input.prenom ?? null,
          input.nom ?? null,
          input.emailPrincipal ?? null,
          input.emailSecondaire ?? null,
          input.telephone ?? null,
          input.fonction ?? null,
          input.organisationPrincipale ?? null,
          input.statutContact ?? null,
          input.niveauRelation ?? null,
          input.proprietaireInterne ?? null,
          input.sourceInitiale ?? null,
          input.consentementMailing ?? null,
          input.dateConsentement ?? null,
          input.origineConsentement ?? null,
          input.notesGenerales ?? null,
          input.dernierContactDate ?? null,
          input.prochaineActionDate ?? null,
          input.customData ? JSON.stringify(input.customData) : null,
        ],
      );
      if (!row) throw new Error('INSERT contact a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateContactInput): Promise<Contact | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
      prenom: { col: 'prenom' },
      nom: { col: 'nom' },
      emailPrincipal: { col: 'email_principal' },
      emailSecondaire: { col: 'email_secondaire' },
      telephone: { col: 'telephone' },
      fonction: { col: 'fonction' },
      organisationPrincipale: { col: 'organisation_principale' },
      statutContact: { col: 'statut_contact', cast: 'statut_contact' },
      niveauRelation: { col: 'niveau_relation', cast: 'niveau_relation' },
      proprietaireInterne: { col: 'proprietaire_interne' },
      sourceInitiale: { col: 'source_initiale' },
      consentementMailing: { col: 'consentement_mailing' },
      dateConsentement: { col: 'date_consentement' },
      origineConsentement: { col: 'origine_consentement' },
      notesGenerales: { col: 'notes_generales' },
      dernierContactDate: { col: 'dernier_contact_date' },
      prochaineActionDate: { col: 'prochaine_action_date' },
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
    if (sets.length === 0) {
      return this.findById(id);
    }
    params.push(id);
    try {
      return await queryOne<Contact>(
        `UPDATE contacts SET ${sets.join(', ')}
          WHERE id_contact = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },
};
