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
      if (!row) throw new InternalError('INSERT template_email a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateTemplateEmailInput): Promise<TemplateEmail | null> {
    const fieldMap: FieldMap = {
      nomTemplate: { col: 'nom_template' },
      projetAssocie: { col: 'projet_associe' },
      typeMessage: { col: 'type_message' },
      objetEmail: { col: 'objet_email' },
      corpsTemplate: { col: 'corps_template' },
      lienDossier: { col: 'lien_dossier' },
      pieceJointeReference: { col: 'piece_jointe_reference' },
      signatureType: { col: 'signature_type' },
      notesUsage: { col: 'notes_usage' },
      actif: { col: 'actif' },
    };
    const result = await dynamicUpdate<TemplateEmail>({
      table: 'templates_emails',
      idColumn: 'id_template',
      id,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(id) : result;
  },
};
