import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  TemplateEmail,
  CreateTemplateEmailInput,
  UpdateTemplateEmailInput,
  ListTemplatesFilters,
} from '../domain/templateEmail';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_template, nom_template, projet_associe, type_message,
  objet_email, corps_template, lien_dossier, piece_jointe_reference,
  signature_type, actif, notes_usage, date_creation, date_maj
`;

export const templateEmailRepository = {
  async findById(id: number): Promise<TemplateEmail | null> {
    return queryOne<TemplateEmail>(
      `SELECT ${COLS} FROM templates_emails WHERE id_template = $1`,
      [id],
    );
  },

  async list(filters: ListTemplatesFilters): Promise<PaginatedResult<TemplateEmail>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.actif !== 'all') {
      where.push(`actif = $${i++}`);
      params.push(filters.actif);
    }
    if (filters.typeMessage) {
      where.push(`type_message = $${i++}`);
      params.push(filters.typeMessage);
    }
    if (filters.projetAssocie !== undefined) {
      where.push(`projet_associe = $${i++}`);
      params.push(filters.projetAssocie);
    }
    if (filters.q) {
      where.push(`(nom_template ILIKE $${i} OR objet_email ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM templates_emails ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<TemplateEmail>(
      `SELECT ${COLS} FROM templates_emails ${whereSql}
        ORDER BY nom_template ASC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateTemplateEmailInput): Promise<TemplateEmail> {
    try {
      const row = await queryOne<TemplateEmail>(
        `INSERT INTO templates_emails
           (nom_template, projet_associe, type_message, objet_email, corps_template,
            lien_dossier, piece_jointe_reference, signature_type, notes_usage)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING ${COLS}`,
        [
          input.nomTemplate,
          input.projetAssocie ?? null,
          input.typeMessage,
          input.objetEmail,
          input.corpsTemplate,
          input.lienDossier ?? null,
          input.pieceJointeReference ?? null,
          input.signatureType ?? null,
          input.notesUsage ?? null,
        ],
      );
      if (!row) throw new Error('INSERT template_email a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateTemplateEmailInput): Promise<TemplateEmail | null> {
    const fieldMap: Record<string, string> = {
      nomTemplate: 'nom_template',
      projetAssocie: 'projet_associe',
      typeMessage: 'type_message',
      objetEmail: 'objet_email',
      corpsTemplate: 'corps_template',
      lienDossier: 'lien_dossier',
      pieceJointeReference: 'piece_jointe_reference',
      signatureType: 'signature_type',
      notesUsage: 'notes_usage',
      actif: 'actif',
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
      return await queryOne<TemplateEmail>(
        `UPDATE templates_emails SET ${sets.join(', ')}
          WHERE id_template = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },
};
