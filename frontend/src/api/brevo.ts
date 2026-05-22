import { apiGet, apiPost } from './client';

export interface BrevoStatus {
  configured: boolean;
  connected: boolean;
  email: string | null;
  message: string | null;
}

export interface BrevoCampaign {
  id: number;
  name: string;
  subject: string | null;
  status: string;
}

export const brevoApi = {
  status: () => apiGet<BrevoStatus>('/api/brevo/status'),
  sync: () => apiPost<{ listId: number; envoyes: number }>('/api/brevo/sync'),
  campaigns: () => apiGet<{ campaigns: BrevoCampaign[] }>('/api/brevo/campaigns'),
};
