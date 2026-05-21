export type Priorite = 'basse' | 'moyenne' | 'haute' | 'critique';

export type PhaseProjet =
  | 'ideation'
  | 'cadrage'
  | 'actif'
  | 'pause'
  | 'bilan'
  | 'archive';

export interface Projet {
  idProjet: number;
  nomProjet: string;
  codeProjet: string;
  typeProjet: string | null;
  descriptionCourte: string | null;
  responsableInterne: number | null;
  coResponsable: number | null;
  phaseProjet: PhaseProjet | null;
  priorite: Priorite | null;
  dateDebut: string | null;
  dateFin: string | null;
  publicsCibles: string | null;
  documentsReference: string | null;
  lienDossier: string | null;
  actif: boolean;
  customData: Record<string, unknown>;
  dateCreation: Date;
  dateMaj: Date;
}

export interface CreateProjetInput {
  nomProjet: string;
  codeProjet: string;
  typeProjet?: string;
  descriptionCourte?: string;
  responsableInterne?: number;
  coResponsable?: number;
  phaseProjet?: PhaseProjet;
  priorite?: Priorite;
  dateDebut?: string;
  dateFin?: string;
  publicsCibles?: string;
  documentsReference?: string;
  lienDossier?: string;
  customData?: Record<string, unknown>;
}

export interface UpdateProjetInput {
  nomProjet?: string;
  typeProjet?: string | null;
  descriptionCourte?: string | null;
  responsableInterne?: number | null;
  coResponsable?: number | null;
  phaseProjet?: PhaseProjet | null;
  priorite?: Priorite | null;
  dateDebut?: string | null;
  dateFin?: string | null;
  publicsCibles?: string | null;
  documentsReference?: string | null;
  lienDossier?: string | null;
  actif?: boolean;
  customData?: Record<string, unknown>;
}

export interface ListProjetsFilters {
  q?: string;
  actif?: boolean | 'all';
  page: number;
  pageSize: number;
}
