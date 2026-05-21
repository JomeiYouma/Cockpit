/**
 * Conversion snake_case ↔ camelCase à la frontière repository ↔ services.
 * Tout ce qui sort d'un repository doit déjà être en camelCase.
 */

export function snakeToCamel(input: string): string {
  return input.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

export function camelToSnake(input: string): string {
  return input.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

type Plain = Record<string, unknown>;

export function rowToCamel<T = Plain>(row: Plain): T {
  const out: Plain = {};
  for (const key of Object.keys(row)) {
    out[snakeToCamel(key)] = row[key];
  }
  return out as T;
}

export function rowsToCamel<T = Plain>(rows: Plain[]): T[] {
  return rows.map((r) => rowToCamel<T>(r));
}

export function objectToSnake(obj: Plain): Plain {
  const out: Plain = {};
  for (const key of Object.keys(obj)) {
    out[camelToSnake(key)] = obj[key];
  }
  return out;
}
