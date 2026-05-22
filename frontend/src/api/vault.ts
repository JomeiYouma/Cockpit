import { apiGet, apiPost } from './client';

export type VaultState = 'unlocked' | 'locked' | 'unauthenticated' | 'unavailable';

export interface VaultStatus {
  state: VaultState;
  message: string | null;
}

export interface VaultItemSummary {
  id: string;
  name: string;
  username: string | null;
  uris: string[];
  hasPassword: boolean;
  hasTotp: boolean;
}

export interface VaultItemDetail extends VaultItemSummary {
  password: string | null;
  totp: string | null;
  notes: string | null;
}

export const vaultApi = {
  status: () => apiGet<VaultStatus>('/api/vault/status'),
  unlock: (password: string) => apiPost<VaultStatus>('/api/vault/unlock', { password }),
  lock: () => apiPost<VaultStatus>('/api/vault/lock'),
  sync: () => apiPost<void>('/api/vault/sync'),
  items: (q?: string) =>
    apiGet<{ items: VaultItemSummary[] }>('/api/vault/items', q ? { q } : undefined),
  item: (id: string) => apiGet<{ item: VaultItemDetail }>(`/api/vault/items/${id}`),
};
