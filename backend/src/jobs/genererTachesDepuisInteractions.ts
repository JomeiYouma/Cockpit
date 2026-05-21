import { pool } from '../config/db';
import { tx } from '../db/client';
import { rowsToCamel } from '../lib/caseConvert';
import { logger } from '../config/logger';
import { auditService } from '../services/auditService';
import type { Interaction } from '../domain/interaction';

interface Result {
  processed: number;
  created: number;
  failed: number;
}

/**
 * Pour chaque interaction avec `suite_a_donner` non vide et `tache_generee=false`,
 * crée automatiquement une `tache` reliée à l'interaction et marque l'interaction
 * comme traitée. Idempotent : ne re-traite jamais une interaction déjà marquée.
 */
export async function genererTachesDepuisInteractions(): Promise<Result> {
  const result: Result = { processed: 0, created: 0, failed: 0 };

  const pendingRes = await pool.query(`
    SELECT id_interaction, titre_interaction, suite_a_donner, niveau_priorite,
           contact_principal, organisation_principale, projet_principal,
           responsable_interne, date_echeance_suivi
      FROM interactions
     WHERE tache_generee = FALSE
       AND suite_a_donner IS NOT NULL
       AND length(trim(suite_a_donner)) > 0
  `);
  const pending = rowsToCamel<Interaction>(pendingRes.rows);
  result.processed = pending.length;

  for (const i of pending) {
    try {
      const tache = await tx(async (client) => {
        const insert = await client.query(
          `INSERT INTO taches
             (titre_tache, description, type_tache, statut_tache,
              priorite, contact_associe, organisation_associee, projet_associe,
              interaction_source, responsable, date_echeance)
           VALUES ($1, $2, 'autre', 'a_faire', $3, $4, $5, $6, $7, $8, $9)
           RETURNING id_tache`,
          [
            `Suite à : ${i.titreInteraction}`,
            i.suiteADonner,
            i.niveauPriorite ?? null,
            i.contactPrincipal ?? null,
            i.organisationPrincipale ?? null,
            i.projetPrincipal ?? null,
            i.idInteraction,
            i.responsableInterne ?? null,
            i.dateEcheanceSuivi ?? null,
          ],
        );
        await client.query(
          `UPDATE interactions SET tache_generee = TRUE WHERE id_interaction = $1`,
          [i.idInteraction],
        );
        return insert.rows[0] as { id_tache: number };
      });

      await auditService.log({
        type: 'tache.create',
        entiteType: 'tache',
        entiteId: tache.id_tache,
        payload: { source: 'job:genererTaches', interactionSource: i.idInteraction },
      });
      result.created++;
    } catch (err) {
      logger.error(
        { err, idInteraction: i.idInteraction },
        'Échec génération tâche depuis interaction',
      );
      result.failed++;
    }
  }

  if (result.processed > 0) {
    logger.info(
      { processed: result.processed, created: result.created, failed: result.failed },
      'Job genererTachesDepuisInteractions terminé',
    );
  }
  return result;
}
