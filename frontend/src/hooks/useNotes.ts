import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  notesApi,
  type CreateNoteInput,
  type ListNotesParams,
  type UpdateNoteInput,
} from '@/api/notes';

export const notesKeys = {
  all: ['notes'] as const,
  list: (params?: ListNotesParams) => ['notes', 'list', params] as const,
  detail: (id: number) => ['notes', 'detail', id] as const,
};

export function useNotesList(params?: ListNotesParams) {
  return useQuery({
    queryKey: notesKeys.list(params),
    queryFn: () => notesApi.list(params),
    placeholderData: (previous) => previous,
  });
}

export function useNote(id: number | null | undefined) {
  return useQuery({
    queryKey: id ? notesKeys.detail(id) : ['notes', 'detail', 'undefined'],
    queryFn: () => notesApi.getById(id!),
    enabled: id != null,
  });
}

export function useCreateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateNoteInput) => notesApi.create(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: notesKeys.all }),
  });
}

export function useUpdateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: UpdateNoteInput }) =>
      notesApi.update(id, patch),
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: notesKeys.all });
      qc.invalidateQueries({ queryKey: notesKeys.detail(vars.id) });
    },
  });
}

export function useDeleteNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notesApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: notesKeys.all }),
  });
}
