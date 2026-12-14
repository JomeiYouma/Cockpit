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
  responsable_interne, niveau_priorite, date_echeance_suivi, tache_generee,
  origine_email, email_message_id, template_email_utilise, date_creation
`;

export const interactionRepository = {
  async findById(id: number, client?: PoolClient): Promise<Interaction | null> {
    return queryOne<Interaction>(
      `SELECT ${COLS} FROM interactions WHERE id_interaction = $1`,
      [id],
      client,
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
    if (filters.tacheGeneree !== undefined) {
      where.push(`tache_generee = $${i++}`);
      params.push(filters.tacheGeneree);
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
            origine_email, email_message_id, template_email_utilise)
         VALUES ($1, $2::type_interaction, $3::canal_interaction, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::priorite, $14, $15::origine_email, $16, $17)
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
        ],
      );
      if (!row) throw new InternalError('INSERT interaction a renvoyé 0 ligne');
      return row;
    } catch (err) {
      throw mapPgError(err);
    }
  },

  async update(id: number, patch: UpdateInteractionInput): Promise<Interaction | null> {
    const fieldMap: FieldMap = {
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
      tacheGeneree: { col: 'tache_generee' },
      origineEmail: { col: 'origine_email', cast: 'origine_email' },
      emailMessageId: { col: 'email_message_id' },
      templateEmailUtilise: { col: 'template_email_utilise' },
    };
    const result = await dynamicUpdate<Interaction>({
      table: 'interactions',
      idColumn: 'id_interaction',
      id,
      patch,
      fieldMap,
      returningCols: COLS,
    });
    return result === NO_FIELDS_TO_UPDATE ? this.findById(id) : result;
  },

  async delete(id: number): Promise<boolean> {
    const row = await queryOne<{ id_interaction: number }>(
      `DELETE FROM interactions WHERE id_interaction = $1 RETURNING id_interaction`,
      [id],
    );
    return row !== null;
  },

  /**
   * Lists the ids of interactions that still need side effects (follow-up
   * task creation). Used by the `genererTaches` cron job, which catches up
   * on interactions for which the synchronous helper failed.
   */
  async listPendingEffects(): Promise<number[]> {
    const rows = await query<{ idInteraction: number }>(
      `SELECT id_interaction FROM interactions
        WHERE tache_generee = FALSE
          AND (
            (suite_a_donner IS NOT NULL AND length(trim(suite_a_donner)) > 0)
            OR date_echeance_suivi IS NOT NULL
          )`,
    );
    return rows.map((r) => r.idInteraction);
  },

  /** Flags the interaction as "follow-up task already created". Idempotent. */
  async markTacheGeneree(id: number, client?: PoolClient): Promise<void> {
    await queryOne(
      `UPDATE interactions SET tache_generee = TRUE WHERE id_interaction = $1`,
      [id],
      client,
    );
  },
};
