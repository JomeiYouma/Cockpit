import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { jobsApi } from '@/api/jobs';

export function useJobsList() {
  return useQuery({
    queryKey: ['jobs', 'list'],
    queryFn: jobsApi.list,
    refetchInterval: 10_000,
  });
}

export function useRunJob() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => jobsApi.run(name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['jobs', 'list'] });
    },
  });
}
