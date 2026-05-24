import { apiGet, apiPost } from './client';

export interface NotionPage {
  idPage: string;
  titre: string;
  iconEmoji: string | null;
  url: string;
  markdownCache: string;
  lastEditedTime: string;
  dateSync: string;
}

export interface NotionStatus {
  configured: boolean;
  mode: 'database' | 'page-hierarchy' | 'disabled';
  sourceId: string | null;
  lastSync: string | null;
  syncing: boolean;
}

export const notionApi = {
  status: () => apiGet<NotionStatus>('/api/notion/status'),
  pages: () => apiGet<{ items: NotionPage[] }>('/api/notion/pages'),
  page: (id: string) => apiGet<{ page: NotionPage }>(`/api/notion/pages/${id}`),
  sync: () => apiPost<{ synced: number; skipped: number }>('/api/notion/sync'),
};
