import { ApiError } from '@/api/client';

/**
 * Builds the `description` of an error toast from an exception raised by
 * the API. For a validation `ApiError` (Zod on the backend), lists the
 * offending fields; otherwise just returns the message.
 *
 * The Zod payload is `{ formErrors: string[], fieldErrors: Record<string, string[]> }`
 * (see `err.flatten()` in `errorHandler.ts`).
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
