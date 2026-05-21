import { apiGet, apiPatch } from './client';
import type { RoleUser, User } from '@/types/api';

export interface UpdateUserInput {
  role?: RoleUser;
  nomComplet?: string;
  actif?: boolean;
}

export const usersApi = {
  list: () => apiGet<{ users: User[] }>('/api/users'),
  update: (id: number, patch: UpdateUserInput) =>
    apiPatch<{ user: User }>(`/api/users/${id}`, patch),
};
