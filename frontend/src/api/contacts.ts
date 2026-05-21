import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type {
  Contact,
  NiveauInteret,
  PaginatedResult,
  RoleContactProjet,
  StatutContact,
  StatutLienContactProjet,
} from '@/types/api';

export interface EvenementContactLinkInverse {
  idEvenementContact: number;
  role: string | null;
  notes: string | null;
  dateCreation: string;
  evenement: {
    idEvenement: number;
    nomEvenement: string;
    typeEvenement: string | null;
    dateDebut: string | null;
    dateFin: string | null;
    lieu: string | null;
    ville: string | null;
  };
}

export interface ContactProjetLinkInverse {
  idContactProjet: number;
  roleDansProjet: RoleContactProjet | null;
  niveauInteret: NiveauInteret | null;
  statutLien: StatutLienContactProjet | null;
  notes: string | null;
  dateCreation: string;
  projet: {
    idProjet: number;
    nomProjet: string;
    codeProjet: string;
    actif: boolean;
  };
}

export interface ListContactsParams {
  q?: string;
  statutContact?: StatutContact;
  categorie?: string;
  organisationPrincipale?: number;
  consentementMailing?: boolean;
  actif?: boolean | 'all';
  page?: number;
  pageSize?: number;
}

export type CreateContactInput = Partial<{
  prenom: string;
  nom: string;
  categorie: string;
  sousCategorie: string;
  emailPrincipal: string;
  emailSecondaire: string;
  telephone: string;
  fonction: string;
  organisationPrincipale: number;
  statutContact: StatutContact;
  niveauRelation: string;
  sourceInitiale: string;
  consentementMailing: boolean;
  dateConsentement: string;
  origineConsentement: string;
  notesGenerales: string;
  dernierContactDate: string;
  prochaineActionDate: string;
}>;

export type UpdateContactInput = CreateContactInput & { actif?: boolean };

export const contactsApi = {
  list: (params?: ListContactsParams) =>
    apiGet<PaginatedResult<Contact>>('/api/contacts', params),

  getById: (id: number) =>
    apiGet<{ contact: Contact }>(`/api/contacts/${id}`),

  create: (input: CreateContactInput, force = false) =>
    apiPost<{ contact: Contact }>('/api/contacts', input, { force }),

  update: (id: number, patch: UpdateContactInput) =>
    apiPatch<{ contact: Contact }>(`/api/contacts/${id}`, patch),

  deactivate: (id: number) =>
    apiDelete<{ contact: Contact }>(`/api/contacts/${id}`),

  listProjets: (id: number) =>
    apiGet<{ items: ContactProjetLinkInverse[] }>(`/api/contacts/${id}/projets`),

  listEvenements: (id: number) =>
    apiGet<{ items: EvenementContactLinkInverse[] }>(`/api/contacts/${id}/evenements`),
};
