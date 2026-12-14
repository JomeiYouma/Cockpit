import {
  applyPendingInteractionEffects,
  type ApplyAllResult,
} from '../services/interactionAutoLinkService';

/**
 * Safety net for the synchronous creation done by
 * `interactionService.create/update`: picks up interactions whose side
 * effects (follow-up task, join rows) could not be applied synchronously
 * (FK, race condition, bulk import, etc.).
 */
export async function genererTachesDepuisInteractions(): Promise<ApplyAllResult> {
  return applyPendingInteractionEffects();
}
