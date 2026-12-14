/**
 * Confirmation keys the user chose to skip for the rest of the session.
 * Deliberately kept in memory (module-level Set): reloading the app forgets
 * everything, which is the intended effect.
 */
const skipped = new Set<string>();

export function shouldSkipConfirm(key: string): boolean {
  return skipped.has(key);
}

export function markSkipConfirm(key: string): void {
  skipped.add(key);
}
