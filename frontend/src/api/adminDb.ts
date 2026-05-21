import { apiGet } from './client';

export interface DbColumn {
  name: string;
  type: string;
  nullable: boolean;
  isPk: boolean;
  isFk: boolean;
}

export interface DbTable {
  name: string;
  columns: DbColumn[];
}

export interface DbForeignKey {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

export interface DbSchema {
  tables: DbTable[];
  foreignKeys: DbForeignKey[];
}

export const adminDbApi = {
  getSchema: () => apiGet<DbSchema>('/api/admin/db/schema'),
};
