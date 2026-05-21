import { customFieldsToCsvColumns, exportCsv, type CsvColumn } from '@/lib/csvExport';
import { useEntitySchema } from '@/hooks/useSchema';
import type { EntityType } from '@/api/schema';

/**
 * Combine les colonnes natives passées par le caller avec les custom fields
 * récupérés du schéma de l'entité, et renvoie une fonction `export()` prête à
 * être branchée sur un bouton.
 */
export function useEntityCsvExport<T extends { customData?: Record<string, unknown> | null }>(
  entity: EntityType,
  nativeCols: readonly CsvColumn<T>[],
) {
  const schemaQuery = useEntitySchema(entity);
  const customFields = schemaQuery.data?.schema.customFields ?? [];
  const customCols = customFieldsToCsvColumns<T>(customFields);
  const allCols = [...nativeCols, ...customCols];

  return (filename: string, rows: readonly T[] | undefined) => {
    if (!rows || rows.length === 0) return;
    exportCsv(filename, rows, allCols);
  };
}
