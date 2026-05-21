import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mailingApi,
  type CreateSegmentInput,
  type CreateSubscriptionInput,
  type ListSegmentsParams,
  type ListSubscriptionsParams,
  type UpdateSegmentInput,
} from '@/api/mailing';

export const mailingKeys = {
  segments: ['mailing', 'segments'] as const,
  segmentsList: (params?: ListSegmentsParams) =>
    ['mailing', 'segments', 'list', params] as const,
  subscriptions: ['mailing', 'subscriptions'] as const,
  subscriptionsList: (params?: ListSubscriptionsParams) =>
    ['mailing', 'subscriptions', 'list', params] as const,
};

export function useSegmentsList(params?: ListSegmentsParams) {
  return useQuery({
    queryKey: mailingKeys.segmentsList(params),
    queryFn: () => mailingApi.listSegments(params),
    placeholderData: (p) => p,
  });
}

export function useSegmentsForSelect() {
  return useQuery({
    queryKey: mailingKeys.segmentsList({ pageSize: 200, actif: true }),
    queryFn: () => mailingApi.listSegments({ pageSize: 200, actif: true }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useSubscriptionsList(params?: ListSubscriptionsParams) {
  return useQuery({
    queryKey: mailingKeys.subscriptionsList(params),
    queryFn: () => mailingApi.listSubscriptions(params),
    placeholderData: (p) => p,
  });
}

export function useCreateSegment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSegmentInput) => mailingApi.createSegment(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: mailingKeys.segments }),
  });
}

export function useUpdateSegment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateSegmentInput }) =>
      mailingApi.updateSegment(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: mailingKeys.segments }),
  });
}

export function useDeactivateSegment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => mailingApi.deactivateSegment(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: mailingKeys.segments }),
  });
}

export function useCreateSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSubscriptionInput) => mailingApi.createSubscription(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: mailingKeys.subscriptions }),
  });
}

export function useUnsubscribe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => mailingApi.unsubscribe(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: mailingKeys.subscriptions }),
  });
}

export function useSyncMailing() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mailingApi.sync(),
    onSuccess: () => qc.invalidateQueries({ queryKey: mailingKeys.subscriptions }),
  });
}
