import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changePassword, fetchMe, login, logout } from '@/api/auth';

export function useMe() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: fetchMe,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ email, motDePasse }: { email: string; motDePasse: string }) =>
      login(email, motDePasse),
    onSuccess: (data) => {
      qc.setQueryData(['auth', 'me'], data);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      qc.clear();
      window.location.href = '/login';
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: ({
      motDePasseActuel,
      nouveauMotDePasse,
    }: {
      motDePasseActuel: string;
      nouveauMotDePasse: string;
    }) => changePassword(motDePasseActuel, nouveauMotDePasse),
  });
}
