import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  ContactMailing,
  CreateContactMailingInput,
  UpdateContactMailingInput,
  ListContactMailingFilters,
  StatutSubscription,
} from '../domain/contactMailing';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_contact_mailing, contact, segment, email_utilise,
  statut_subscription, date_sync, source_sync, notes
`;

export const contactMailingRepository = {
  async findById(id: number): Promise<ContactMailing | null> {
    return queryOne<ContactMailing>(
      `SELECT ${COLS} FROM contacts_mailing WHERE id_contact_mailing = $1`,
      [id],
    );
  },

  async list(filters: ListContactMailingFilters): Promise<PaginatedResult<ContactMailing>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.contact !== undefined) {
      where.push(`contact = $${i++}`);
      params.push(filters.contact);
    }
    if (filters.segment !== undefined) {
      where.push(`segment = $${i++}`);
      params.push(filters.segment);
    }
    if (filters.statutSubscription) {
      where.push(`statut_subscription = $${i++}`);
      params.push(filters.statutSubscription);
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM contacts_mailing ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<ContactMailing>(
      `SELECT ${COLS} FROM contacts_mailing ${whereSql}
        ORDER BY id_contact_mailing DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  /** Toutes les souscriptions en attente, peu importe la pagination. */
  async findByStatut(statut: StatutSubscription): Promise<ContactMailing[]> {
    return query<ContactMailing>(
      `SELECT ${COLS} FROM contacts_mailing WHERE statut_subscription = $1`,
      [statut],
    );
  },

  async insert(input: CreateContactMailingInput, emailUtilise: string): Promise<ContactMailing> {
    try {
      const row = await queryOne<ContactMailing>(
        `INSERT INTO contacts_mailing
           (contact, segment, email_utilise, source_sync, notes)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${COLS}`,
        [
          input.contact,
          input.segment,
          emailUtilise,
          input.sourceSync ?? null,
          input.notes ?? null,
        ],
      );
      if (!row) throw new Error('INSERT contact_mailing a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(
    id: number,
    patch: UpdateContactMailingInput & { dateSync?: Date | null },
  ): Promise<ContactMailing | null> {
    const fieldMap: Record<string, string> = {
      statutSubscription: 'statut_subscription',
      emailUtilise: 'email_utilise',
      sourceSync: 'source_sync',
      notes: 'notes',
      dateSync: 'date_sync',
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
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    try {
      return await queryOne<ContactMailing>(
        `UPDATE contacts_mailing SET ${sets.join(', ')}
          WHERE id_contact_mailing = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },
};
