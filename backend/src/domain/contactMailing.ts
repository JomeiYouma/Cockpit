export type StatutSubscription =
  | 'a_synchroniser'
  | 'synchronise'
  | 'desinscrit'
  | 'erreur'
  | 'bloque';

export interface ContactMailing {
  idContactMailing: number;
  contact: number;
  segment: number;
  emailUtilise: string;
  statutSubscription: StatutSubscription;
  dateSync: Date | null;
  sourceSync: string | null;
  notes: string | null;
}

export interface CreateContactMailingInput {
  contact: number;
  segment: number;
  emailUtilise?: string;
  sourceSync?: string;
  notes?: string;
}

export interface UpdateContactMailingInput {
  statutSubscription?: StatutSubscription;
  emailUtilise?: string;
  sourceSync?: string | null;
  notes?: string | null;
}

export interface ListContactMailingFilters {
  contact?: number;
  segment?: number;
  statutSubscription?: StatutSubscription;
  page: number;
  pageSize: number;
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
