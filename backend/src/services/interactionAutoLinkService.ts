import { tx } from '../db/client';
import { logger } from '../config/logger';
import { auditService } from './auditService';
import { interactionRepository } from '../repositories/interactionRepository';
import { tacheRepository } from '../repositories/tacheRepository';
import { contactRepository } from '../repositories/contactRepository';
import { contactProjetRepository } from '../repositories/contactProjetRepository';
import { organisationProjetRepository } from '../repositories/organisationProjetRepository';

/**
 * Effets de bord d'une interaction : relie les entités cohabitant dans
 * l'interaction et crée une tâche de suivi si pertinent. Idempotent — appelé
 * en synchrone par interactionService (immédiat pour l'UX) et par le job cron
 * `genererTaches` (filet pour les imports en masse ou échecs sync).
 *
 * Règles :
 *  - Si l'interaction a `contactPrincipal` + `organisationPrincipale` et que
 *    le contact n'a pas encore d'organisationPrincipale → on l'attribue.
 *  - Si elle a `contactPrincipal` + `projetPrincipal` et qu'il n'existe pas
 *    déjà de lien `contacts_projets` → on crée le lien (sans rôle).
 *  - Idem `organisationPrincipale` + `projetPrincipal`.
 *  - Si `tache_generee = false` et (`suite_a_donner` non vide OU
 *    `date_echeance_suivi` renseignée) → on crée une `tache` reliée par
 *    `interaction_source` et on flag l'interaction.
 *  - Bonus : met à jour `contacts.dernier_contact_date` au plus récent.
 *
 * Tous les effets sont dans une seule transaction — soit tout passe, soit
 * rien n'est appliqué (rollback). Les repositories appelés acceptent un
 * PoolClient optionnel pour participer à la transaction.
 */

export interface AutoLinkResult {
  contactOrgLinked: boolean;
  contactProjetLinked: boolean;
  orgProjetLinked: boolean;
  tacheCreated: number | null;
  dernierContactTouched: boolean;
}

export async function applyInteractionAutoEffects(
  interactionId: number,
): Promise<AutoLinkResult> {
  return tx(async (client) => {
    const interaction = await interactionRepository.findById(interactionId, client);
    if (!interaction) {
      return {
        contactOrgLinked: false,
        contactProjetLinked: false,
        orgProjetLinked: false,
        tacheCreated: null,
        dernierContactTouched: false,
      };
    }

    const out: AutoLinkResult = {
      contactOrgLinked: false,
      contactProjetLinked: false,
      orgProjetLinked: false,
      tacheCreated: null,
      dernierContactTouched: false,
    };

    const contactId = interaction.contactPrincipal;
    const orgId = interaction.organisationPrincipale;
    const projetId = interaction.projetPrincipal;

    // 1. Contact → Organisation principale (si pas encore défini sur le contact).
    if (contactId && orgId) {
      out.contactOrgLinked = await contactRepository.setOrganisationIfNull(
        contactId,
        orgId,
        client,
      );
    }

    // 2. Contact ↔ Projet (jonction, créée seulement si absente).
    if (contactId && projetId) {
      out.contactProjetLinked = await contactProjetRepository.ensureLink(
        contactId,
        projetId,
        client,
      );
    }

    // 3. Organisation ↔ Projet (jonction, créée seulement si absente).
    if (orgId && projetId) {
      out.orgProjetLinked = await organisationProjetRepository.ensureLink(
        orgId,
        projetId,
        client,
      );
    }

    // 4. Bonus : dernier_contact_date sur le contact principal.
    if (contactId) {
      await contactRepository.touchDernierContact(
        contactId,
        interaction.dateInteraction instanceof Date
          ? interaction.dateInteraction.toISOString()
          : String(interaction.dateInteraction),
        client,
      );
      out.dernierContactTouched = true;
    }

    // 5. Génération d'une tâche de suivi si pertinent.
    if (!interaction.tacheGeneree) {
      const suite = interaction.suiteADonner;
      const deadline = interaction.dateEcheanceSuivi;
      const hasSuite = !!suite && suite.trim().length > 0;
      const hasDeadline = !!deadline;
      if (hasSuite || hasDeadline) {
        const tache = await tacheRepository.insert(
          {
            titreTache: hasSuite
              ? `Suite à : ${interaction.titreInteraction}`
              : `À faire : ${interaction.titreInteraction}`,
            description: hasSuite ? suite! : undefined,
            typeTache: 'autre',
            statutTache: 'a_faire',
            priorite: interaction.niveauPriorite ?? undefined,
            contactAssocie: contactId ?? undefined,
            organisationAssociee: orgId ?? undefined,
            projetAssocie: projetId ?? undefined,
            interactionSource: interaction.idInteraction,
            responsable: interaction.responsableInterne ?? undefined,
            dateEcheance: deadline ?? undefined,
          },
          client,
        );
        await interactionRepository.markTacheGeneree(interaction.idInteraction, client);
        out.tacheCreated = tache.idTache;
      }
    }

    return out;
  });
}

/**
 * Variante batch — appelée par le cron pour rattraper les interactions dont
 * les effets sync ont échoué (FK, transaction concurrente, import en masse).
 */
export interface ApplyAllResult {
  processed: number;
  created: number;
  failed: number;
}

export async function applyPendingInteractionEffects(): Promise<ApplyAllResult> {
  const result: ApplyAllResult = { processed: 0, created: 0, failed: 0 };
  const ids = await interactionRepository.listPendingEffects();
  result.processed = ids.length;

  for (const id of ids) {
    try {
      const r = await applyInteractionAutoEffects(id);
      if (r.tacheCreated !== null) {
        await auditService.log({
          type: 'tache.create',
          entiteType: 'tache',
          entiteId: r.tacheCreated,
          payload: { source: 'job:genererTaches', interactionSource: id },
        });
        result.created++;
      }
    } catch (err) {
      logger.error(
        { err, idInteraction: id },
        'Échec application effets auto-link interaction',
      );
      result.failed++;
    }
  }

  if (result.processed > 0) {
    logger.info(
      { processed: result.processed, created: result.created, failed: result.failed },
      'Job applyPendingInteractionEffects terminé',
    );
  }
  return result;
}
