import { apiGet, apiPost } from './client';
import type { User } from '@/types/api';

export function fetchMe(): Promise<{ user: User }> {
  return apiGet<{ user: User }>('/api/auth/me');
}

export function login(email: string, motDePasse: string): Promise<{ user: User }> {
  return apiPost<{ user: User }>('/api/auth/login', { email, motDePasse });
}

export function logout(): Promise<void> {
  return apiPost<void>('/api/auth/logout', {});
}

export function changePassword(motDePasseActuel: string, nouveauMotDePasse: string): Promise<void> {
  return apiPost<void>('/api/auth/change-password', { motDePasseActuel, nouveauMotDePasse });
}
