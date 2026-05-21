import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { PaginatedResult } from '@/types/api';

export type StatutSubscription =
  | 'a_synchroniser'
  | 'synchronise'
  | 'desinscrit'
  | 'erreur'
  | 'bloque';

export interface MailingSegment {
  idSegment: number;
  nomSegment: string;
  typeSegment: string | null;
  projetAssocie: number | null;
  sendyListId: string;
  description: string | null;
  actif: boolean;
}

export interface ContactMailing {
  idContactMailing: number;
  contact: number;
  segment: number;
  emailUtilise: string;
  statutSubscription: StatutSubscription;
  dateSync: string | null;
  sourceSync: string | null;
  notes: string | null;
}

export interface SyncResult {
  processed: number;
  succeeded: number;
  failed: number;
  details: Array<{
    idContactMailing: number;
    email: string;
    sendyListId: string;
    ok: boolean;
    message: string;
  }>;
}

export interface ListSegmentsParams {
  q?: string;
  projetAssocie?: number;
  actif?: boolean | 'all';
  page?: number;
  pageSize?: number;
}

export interface ListSubscriptionsParams {
  contact?: number;
  segment?: number;
  statutSubscription?: StatutSubscription;
  page?: number;
  pageSize?: number;
}

export type CreateSegmentInput = {
  nomSegment: string;
  sendyListId: string;
  typeSegment?: string;
  projetAssocie?: number;
  description?: string;
};

export type UpdateSegmentInput = Partial<CreateSegmentInput> & { actif?: boolean };

export type CreateSubscriptionInput = {
  contact: number;
  segment: number;
  emailUtilise?: string;
  sourceSync?: string;
  notes?: string;
};

export const mailingApi = {
  // Segments
  listSegments: (params?: ListSegmentsParams) =>
    apiGet<PaginatedResult<MailingSegment>>('/api/mailing/segments', params),
  getSegment: (id: number) =>
    apiGet<{ segment: MailingSegment }>(`/api/mailing/segments/${id}`),
  createSegment: (input: CreateSegmentInput) =>
    apiPost<{ segment: MailingSegment }>('/api/mailing/segments', input),
  updateSegment: (id: number, patch: UpdateSegmentInput) =>
    apiPatch<{ segment: MailingSegment }>(`/api/mailing/segments/${id}`, patch),
  deactivateSegment: (id: number) =>
    apiDelete<{ segment: MailingSegment }>(`/api/mailing/segments/${id}`),

  // Subscriptions
  listSubscriptions: (params?: ListSubscriptionsParams) =>
    apiGet<PaginatedResult<ContactMailing>>('/api/mailing/subscriptions', params),
  createSubscription: (input: CreateSubscriptionInput) =>
    apiPost<{ subscription: ContactMailing }>('/api/mailing/subscriptions', input),
  unsubscribe: (id: number) =>
    apiDelete<{ subscription: ContactMailing }>(`/api/mailing/subscriptions/${id}`),

  // Sync
  sync: () => apiPost<SyncResult>('/api/mailing/sync', {}),
};
