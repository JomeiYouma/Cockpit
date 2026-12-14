/**
 * Minimal client-side CSV export. UTF-8 with a BOM so that Excel opens
 * accented characters correctly. `;` separator for the French locale (Excel FR).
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
