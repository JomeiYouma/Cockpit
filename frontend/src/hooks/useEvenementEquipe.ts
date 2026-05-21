import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { evenementsApi } from '@/api/evenements';

export const evenementEquipeKeys = {
  list: (evenementId: number) => ['evenement', evenementId, 'equipe'] as const,
};

export function useEvenementEquipe(evenementId: number) {
  return useQuery({
    queryKey: evenementEquipeKeys.list(evenementId),
    queryFn: () => evenementsApi.listEquipe(evenementId),
  });
}

export function useAttachEquipe(evenementId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userInterne: number) =>
      evenementsApi.attachEquipe(evenementId, userInterne),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: evenementEquipeKeys.list(evenementId) }),
  });
}

export function useDetachEquipe(evenementId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: number) => evenementsApi.detachEquipe(evenementId, linkId),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: evenementEquipeKeys.list(evenementId) }),
  });
}
