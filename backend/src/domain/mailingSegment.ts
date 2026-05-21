export type TypeSegment =
  | 'newsletter_generale'
  | 'programme'
  | 'evenementiel'
  | 'partenaires'
  | 'presse';

export interface MailingSegment {
  idSegment: number;
  nomSegment: string;
  typeSegment: TypeSegment | null;
  projetAssocie: number | null;
  sendyListId: string;
  description: string | null;
  actif: boolean;
}

export interface CreateMailingSegmentInput {
  nomSegment: string;
  typeSegment?: TypeSegment;
  projetAssocie?: number;
  sendyListId: string;
  description?: string;
}

export interface UpdateMailingSegmentInput {
  nomSegment?: string;
  typeSegment?: TypeSegment | null;
  projetAssocie?: number | null;
  sendyListId?: string;
  description?: string | null;
  actif?: boolean;
}

export interface ListMailingSegmentsFilters {
  q?: string;
  projetAssocie?: number;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}
