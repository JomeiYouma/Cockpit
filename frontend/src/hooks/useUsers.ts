import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi, type UpdateUserInput } from '@/api/users';

export function useUsersList() {
  return useQuery({
    queryKey: ['users', 'list'],
    queryFn: usersApi.list,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateUserInput }) =>
      usersApi.update(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}
