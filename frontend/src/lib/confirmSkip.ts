/**
 * Liste des clés de confirmation que l'utilisateur a choisi de skip pour la
 * durée de la session. Volontairement stockée en mémoire (module-level Set) :
 * un rechargement de l'app oublie tout — c'est l'effet recherché.
 */
const skipped = new Set<string>();

export function shouldSkipConfirm(key: string): boolean {
  return skipped.has(key);
}

export function markSkipConfirm(key: string): void {
  skipped.add(key);
}
