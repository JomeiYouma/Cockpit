import { tx } from '../db/client';
import { logger } from '../config/logger';
import { auditService } from './auditService';
import { interactionRepository } from '../repositories/interactionRepository';
import { tacheRepository } from '../repositories/tacheRepository';
import { contactRepository } from '../repositories/contactRepository';
import { contactProjetRepository } from '../repositories/contactProjetRepository';
import { organisationProjetRepository } from '../repositories/organisationProjetRepository';

/**
 * Side effects of an interaction: links the entities that appear together
 * in the interaction and creates a follow-up task when relevant. Idempotent;
 * called synchronously by interactionService (immediate, for the UX) and by
 * the `genererTaches` cron job (safety net for bulk imports or sync failures).
 *
 * Rules:
 *  - If the interaction has `contactPrincipal` + `organisationPrincipale` and
 *    the contact has no organisationPrincipale yet → it is set.
 *  - If it has `contactPrincipal` + `projetPrincipal` and there is no
 *    `contacts_projets` link yet → the link is created (without a role).
 *  - Same for `organisationPrincipale` + `projetPrincipal`.
 *  - If `tache_generee = false` and (`suite_a_donner` is not empty OR
 *    `date_echeance_suivi` is set) → a `tache` linked through
 *    `interaction_source` is created and the interaction is flagged.
 *  - Also updates `contacts.dernier_contact_date` to the most recent date.
 *
 * All effects run in a single transaction: either everything applies or
 * nothing does (rollback). The repositories involved accept an optional
 * PoolClient to take part in the transaction.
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

    // 1. Contact → main organisation (if not set on the contact yet).
    if (contactId && orgId) {
      out.contactOrgLinked = await contactRepository.setOrganisationIfNull(
        contactId,
        orgId,
        client,
      );
    }

    // 2. Contact ↔ project (join row, created only if missing).
    if (contactId && projetId) {
      out.contactProjetLinked = await contactProjetRepository.ensureLink(
        contactId,
        projetId,
        client,
      );
    }

    // 3. Organisation ↔ project (join row, created only if missing).
    if (orgId && projetId) {
      out.orgProjetLinked = await organisationProjetRepository.ensureLink(
        orgId,
        projetId,
        client,
      );
    }

    // 4. dernier_contact_date on the main contact.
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

    // 5. Create a follow-up task when relevant.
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
 * Batch variant, called by the cron job to catch up on interactions whose
 * synchronous side effects failed (FK, concurrent transaction, bulk import).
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
        'Failed to apply interaction auto-link effects',
      );
      result.failed++;
    }
  }

  if (result.processed > 0) {
    logger.info(
      { processed: result.processed, created: result.created, failed: result.failed },
      'applyPendingInteractionEffects job finished',
    );
  }
  return result;
}
