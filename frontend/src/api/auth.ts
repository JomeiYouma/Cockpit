import { apiGet, apiPost } from './client';
import type { User } from '@/types/api';

export function fetchMe(): Promise<{ user: User }> {
  return apiGet<{ user: User }>('/api/auth/me');
}

export function logout(): Promise<void> {
  return apiPost<void>('/api/auth/logout', {});
}

export function startGoogleLogin(): void {
  window.location.href = '/api/auth/google';
}
