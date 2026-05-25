import {
  applyPendingInteractionEffects,
  type ApplyAllResult,
} from '../services/interactionAutoLinkService';

/**
 * Filet de sécurité pour la création synchrone faite par
 * `interactionService.create/update` : reprend les interactions dont les
 * effets de bord (tâche de suivi, jonctions) n'ont pas pu être appliqués
 * en synchrone (FK, race condition, import en masse, etc.).
 */
export async function genererTachesDepuisInteractions(): Promise<ApplyAllResult> {
  return applyPendingInteractionEffects();
}
