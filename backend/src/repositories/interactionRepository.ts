import { query, queryOne } from '../db/client';
import { mapPgError } from '../lib/pgErrors';
import type {
  Interaction,
  CreateInteractionInput,
  UpdateInteractionInput,
  ListInteractionsFilters,
} from '../domain/interaction';
import type { PaginatedResult } from '../domain/common';

const COLS = `
  id_interaction, date_interaction, type_interaction, canal,
  contact_principal, organisation_principale, projet_principal, evenement_associe,
  titre_interaction, resume, documents_envoyes, suite_a_donner,
  responsable_interne, niveau_priorite, date_echeance_suivi, action_generee,
  origine_email, email_message_id, template_email_utilise, custom_data, date_creation
`;

export const interactionRepository = {
  async findById(id: number): Promise<Interaction | null> {
    return queryOne<Interaction>(
      `SELECT ${COLS} FROM interactions WHERE id_interaction = $1`,
      [id],
    );
  },

  async list(filters: ListInteractionsFilters): Promise<PaginatedResult<Interaction>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let i = 1;

    if (filters.typeInteraction) {
      where.push(`type_interaction = $${i++}`);
      params.push(filters.typeInteraction);
    }
    if (filters.canal) {
      where.push(`canal = $${i++}`);
      params.push(filters.canal);
    }
    if (filters.contactPrincipal !== undefined) {
      where.push(`contact_principal = $${i++}`);
      params.push(filters.contactPrincipal);
    }
    if (filters.organisationPrincipale !== undefined) {
      where.push(`organisation_principale = $${i++}`);
      params.push(filters.organisationPrincipale);
    }
    if (filters.projetPrincipal !== undefined) {
      where.push(`projet_principal = $${i++}`);
      params.push(filters.projetPrincipal);
    }
    if (filters.evenementAssocie !== undefined) {
      where.push(`evenement_associe = $${i++}`);
      params.push(filters.evenementAssocie);
    }
    if (filters.responsableInterne !== undefined) {
      where.push(`responsable_interne = $${i++}`);
      params.push(filters.responsableInterne);
    }
    if (filters.origineEmail) {
      where.push(`origine_email = $${i++}`);
      params.push(filters.origineEmail);
    }
    if (filters.actionGeneree !== undefined) {
      where.push(`action_generee = $${i++}`);
      params.push(filters.actionGeneree);
    }
    if (filters.dateInteractionDu) {
      where.push(`date_interaction >= $${i++}`);
      params.push(filters.dateInteractionDu);
    }
    if (filters.dateInteractionAu) {
      where.push(`date_interaction <= $${i++}`);
      params.push(filters.dateInteractionAu);
    }
    if (filters.q) {
      where.push(`(titre_interaction ILIKE $${i} OR resume ILIKE $${i} OR suite_a_donner ILIKE $${i})`);
      params.push(`%${filters.q}%`);
      i++;
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (filters.page - 1) * filters.pageSize;

    const totalRow = await queryOne<{ count: string }>(
      `SELECT count(*)::text AS count FROM interactions ${whereSql}`,
      params,
    );
    const total = totalRow ? Number(totalRow.count) : 0;

    const items = await query<Interaction>(
      `SELECT ${COLS} FROM interactions ${whereSql}
        ORDER BY date_interaction DESC
        LIMIT $${i++} OFFSET $${i}`,
      [...params, filters.pageSize, offset],
    );

    return { items, page: filters.page, pageSize: filters.pageSize, total };
  },

  async insert(input: CreateInteractionInput): Promise<Interaction> {
    try {
      const row = await queryOne<Interaction>(
        `INSERT INTO interactions
           (date_interaction, type_interaction, canal,
            contact_principal, organisation_principale, projet_principal, evenement_associe,
            titre_interaction, resume, documents_envoyes, suite_a_donner,
            responsable_interne, niveau_priorite, date_echeance_suivi,
            origine_email, email_message_id, template_email_utilise, custom_data)
         VALUES ($1, $2::type_interaction, $3::canal_interaction, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::priorite, $14, $15::origine_email, $16, $17, COALESCE($18::jsonb, '{}'::jsonb))
         RETURNING ${COLS}`,
        [
          input.dateInteraction,
          input.typeInteraction,
          input.canal ?? null,
          input.contactPrincipal ?? null,
          input.organisationPrincipale ?? null,
          input.projetPrincipal ?? null,
          input.evenementAssocie ?? null,
          input.titreInteraction,
          input.resume ?? null,
          input.documentsEnvoyes ?? null,
          input.suiteADonner ?? null,
          input.responsableInterne ?? null,
          input.niveauPriorite ?? null,
          input.dateEcheanceSuivi ?? null,
          input.origineEmail ?? null,
          input.emailMessageId ?? null,
          input.templateEmailUtilise ?? null,
          input.customData ? JSON.stringify(input.customData) : null,
        ],
      );
      if (!row) throw new Error('INSERT interaction a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateInteractionInput): Promise<Interaction | null> {
    const fieldMap: Record<string, { col: string; cast?: string }> = {
      dateInteraction: { col: 'date_interaction' },
      typeInteraction: { col: 'type_interaction', cast: 'type_interaction' },
      canal: { col: 'canal', cast: 'canal_interaction' },
      contactPrincipal: { col: 'contact_principal' },
      organisationPrincipale: { col: 'organisation_principale' },
      projetPrincipal: { col: 'projet_principal' },
      evenementAssocie: { col: 'evenement_associe' },
      titreInteraction: { col: 'titre_interaction' },
      resume: { col: 'resume' },
      documentsEnvoyes: { col: 'documents_envoyes' },
      suiteADonner: { col: 'suite_a_donner' },
      responsableInterne: { col: 'responsable_interne' },
      niveauPriorite: { col: 'niveau_priorite', cast: 'priorite' },
      dateEcheanceSuivi: { col: 'date_echeance_suivi' },
      actionGeneree: { col: 'action_generee' },
      origineEmail: { col: 'origine_email', cast: 'origine_email' },
      emailMessageId: { col: 'email_message_id' },
      templateEmailUtilise: { col: 'template_email_utilise' },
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
    if (sets.length === 0) return this.findById(id);
    params.push(id);
    try {
      return await queryOne<Interaction>(
        `UPDATE interactions SET ${sets.join(', ')}
          WHERE id_interaction = $${i}
          RETURNING ${COLS}`,
        params,
      );
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_interaction: number }>(
      `DELETE FROM interactions WHERE id_interaction = $1 RETURNING id_interaction`,
      [id],
    );
    return row !== null;
  },
};
