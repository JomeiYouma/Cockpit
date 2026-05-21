/**
 * Export CSV minimal côté client. Encodage UTF-8 avec BOM pour qu'Excel
 * ouvre correctement les accents. Séparateur `;` pour la locale FR (Excel FR).
 */

type Cell = string | number | boolean | Date | null | undefined;

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => Cell;
}

function escapeCell(cell: Cell): string {
  if (cell === null || cell === undefined) return '';
  let s: string;
  if (cell instanceof Date) s = cell.toISOString();
  else if (typeof cell === 'boolean') s = cell ? 'oui' : 'non';
  else s = String(cell);
  if (/[;"\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const header = columns.map((c) => escapeCell(c.header)).join(';');
  const body = rows
    .map((row) => columns.map((c) => escapeCell(c.value(row))).join(';'))
    .join('\r\n');
  return `﻿${header}\r\n${body}`;
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function exportCsv<T>(
  filename: string,
  rows: readonly T[],
  columns: readonly CsvColumn<T>[],
): void {
  downloadCsv(filename, toCsv(rows, columns));
}

/**
 * Construit dynamiquement les colonnes pour les custom fields d'une entité.
 * À concaténer aux colonnes natives avant l'export.
 */
export function customFieldsToCsvColumns<T extends { customData?: Record<string, unknown> | null }>(
  customFields: ReadonlyArray<{ fieldKey: string; label: string; typeField: string }>,
): CsvColumn<T>[] {
  return customFields.map((f) => ({
    header: f.label,
    value: (row) => {
      const v = row.customData?.[f.fieldKey];
      if (v === undefined || v === null) return null;
      if (f.typeField === 'boolean') return v ? 'oui' : 'non';
      return typeof v === 'object' ? JSON.stringify(v) : (v as Cell);
    },
  }));
}
