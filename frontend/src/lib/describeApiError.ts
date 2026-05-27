import { ApiError } from '@/api/client';

/**
 * Construit le `description` d'un toast d'erreur à partir d'une exception
 * remontée par l'API. Si c'est une `ApiError` de validation (Zod côté
 * backend), liste les champs fautifs ; sinon retourne juste le message.
 *
 * Le payload Zod est `{ formErrors: string[], fieldErrors: Record<string, string[]> }`
 * (cf. `err.flatten()` dans `errorHandler.ts`).
 */
export function describeApiError(err: unknown, fallback = 'Erreur'): string {
  if (err instanceof ApiError) {
    const details = err.details as
      | { formErrors?: string[]; fieldErrors?: Record<string, string[]> }
      | undefined;

    const parts: string[] = [];
    if (details?.fieldErrors) {
      for (const [field, errors] of Object.entries(details.fieldErrors)) {
        if (errors.length) parts.push(`${field} : ${errors.join(', ')}`);
      }
    }
    if (details?.formErrors?.length) parts.push(...details.formErrors);

    if (parts.length) return `${err.message} — ${parts.join(' · ')}`;
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
