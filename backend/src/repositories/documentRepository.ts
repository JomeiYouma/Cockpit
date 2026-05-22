import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Document,
  CreateDocumentInput,
  UpdateDocumentInput,
  ListDocumentsFilters,
} from '../domain/document';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_document, nom, description, categorie, nom_fichier, chemin_stockage,
  type_mime, taille_octets, contact_associe, organisation_associee,
  projet_associe, evenement_associe, uploaded_by, date_creation
`;

export const documentRepository = {
  async findById(id: number): Promise<Document | null> {
    return queryOne<Document>(`SELECT ${COLS} FROM documents WHERE id_document = $1`, [id]);
  },

  async list(filters: ListDocumentsFilters): Promise<PaginatedResult<Document>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.categorie) {
      where.push(`categorie = $${i++}`);
      params.push(filters.categorie);
    }
    if (filters.contactAssocie !== undefined) {
      where.push(`contact_associe = $${i++}`);
      params.push(filters.contactAssocie);
    }
    if (filters.organisationAssociee !== undefined) {
      where.push(`organisation_associee = $${i++}`);
      params.push(filters.organisationAssociee);
    }
    if (filters.projetAssocie !== undefined) {
      where.push(`projet_associe = $${i++}`);
      params.push(filters.projetAssocie);
    }
    if (filters.evenementAssocie !== undefined) {
      where.push(`evenement_associe = $${i++}`);
      params.push(filters.evenementAssocie);
    }
    if (filters.q) {
      where.push(`(nom ILIKE $${i} OR description ILIKE $${i} OR nom_fichier ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM documents ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Document>(
      `SELECT ${COLS} FROM documents ${whereSql}
        ORDER BY date_creation DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateDocumentInput): Promise<Document> {
    try {
      const row = await queryOne<Document>(
        `INSERT INTO documents
           (nom, description, categorie, nom_fichier, chemin_stockage, type_mime,
            taille_octets, contact_associe, organisation_associee, projet_associe,
            evenement_associe, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING ${COLS}`,
        [
          input.nom,
          input.description ?? null,
          input.categorie ?? null,
          input.nomFichier,
          input.cheminStockage,
          input.typeMime ?? null,
          input.tailleOctets,
          input.contactAssocie ?? null,
          input.organisationAssociee ?? null,
          input.projetAssocie ?? null,
          input.evenementAssocie ?? null,
          input.uploadedBy,
        ],
      );
      if (!row) throw new Error('INSERT document a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateDocumentInput): Promise<Document | null> {
    const fieldMap: Record<string, string> = {
      nom: 'nom',
      description: 'description',
      categorie: 'categorie',
      contactAssocie: 'contact_associe',
      organisationAssociee: 'organisation_associee',
      projetAssocie: 'projet_associe',
      evenementAssocie: 'evenement_associe',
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
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    try {
      return await queryOne<Document>(
        `UPDATE documents SET ${sets.join(', ')}
          WHERE id_document = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_document: number }>(
      `DELETE FROM documents WHERE id_document = $1 RETURNING id_document`,
      [id],
    );
    return row !== null;
  },
};
