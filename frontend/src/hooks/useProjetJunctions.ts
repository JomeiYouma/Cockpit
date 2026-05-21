import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  projetsApi,
  type AttachContactInput,
  type AttachOrganisationInput,
} from '@/api/projets';

export const projetJunctionKeys = {
  contacts: (projetId: number) => ['projet', projetId, 'contacts'] as const,
  organisations: (projetId: number) => ['projet', projetId, 'organisations'] as const,
};

export function useProjetContacts(projetId: number) {
  return useQuery({
    queryKey: projetJunctionKeys.contacts(projetId),
    queryFn: () => projetsApi.listContacts(projetId),
  });
}

export function useProjetOrganisations(projetId: number) {
  return useQuery({
    queryKey: projetJunctionKeys.organisations(projetId),
    queryFn: () => projetsApi.listOrganisations(projetId),
  });
}

export function useAttachContactToProjet(projetId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AttachContactInput) =>
      projetsApi.attachContact(projetId, input),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: projetJunctionKeys.contacts(projetId) }),
  });
}

export function useDetachContactFromProjet(projetId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: number) => projetsApi.detachContact(projetId, linkId),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: projetJunctionKeys.contacts(projetId) }),
  });
}

export function useAttachOrganisationToProjet(projetId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AttachOrganisationInput) =>
      projetsApi.attachOrganisation(projetId, input),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: projetJunctionKeys.organisations(projetId) }),
  });
}

export function useDetachOrganisationFromProjet(projetId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: number) => projetsApi.detachOrganisation(projetId, linkId),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: projetJunctionKeys.organisations(projetId) }),
  });
}

export function useContactProjets(contactId: number | null | undefined) {
  return useQuery({
    queryKey: contactId ? ['contact', contactId, 'projets'] : ['contact', 'projets', 'undef'],
    queryFn: async () => {
      const { contactsApi } = await import('@/api/contacts');
      return contactsApi.listProjets(contactId!);
    },
    enabled: contactId != null,
  });
}
