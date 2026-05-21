// Types DTO miroirs du backend. Pour rester DRY on pourrait à terme partager
// via un workspace/monorepo, mais pour cette première itération on duplique.

export type RoleUser = 'admin' | 'membre' | 'lecteur';

export interface User {
  idUser: number;
  email: string;
  nomComplet: string;
  googleSub: string | null;
  role: RoleUser;
  actif: boolean;
  derniereConnexion: string | null;
  dateCreation: string;
  dateMaj: string;
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type StatutContact =
  | 'nouveau'
  | 'a_qualifier'
  | 'qualifie'
  | 'partenaire_en_discussion'
  | 'partenaire_actif'
  | 'client_commanditaire'
  | 'financeur'
  | 'presse'
  | 'chercheur'
  | 'intervenant'
  | 'alumni'
  | 'inactif';

export type NiveauRelation = 'froid' | 'tiede' | 'chaud' | 'strategique';

export type PhaseProjet =
  | 'ideation'
  | 'cadrage'
  | 'actif'
  | 'pause'
  | 'bilan'
  | 'archive';

export type NiveauInteret = 'faible' | 'moyen' | 'fort' | 'partenaire';

export type StatutLienContactProjet = 'prospect' | 'actif' | 'inactif' | 'archive';

export type StatutRelationOrganisationProjet =
  | 'prospect'
  | 'contact_etabli'
  | 'partenaire_actif'
  | 'partenaire_inactif'
  | 'archive';

export type TypeSegment =
  | 'newsletter_generale'
  | 'programme'
  | 'evenementiel'
  | 'partenaires'
  | 'presse';

export interface Contact {
  idContact: number;
  prenom: string | null;
  nom: string | null;
  nomComplet: string;
  emailPrincipal: string | null;
  emailSecondaire: string | null;
  telephone: string | null;
  fonction: string | null;
  organisationPrincipale: number | null;
  statutContact: StatutContact;
  niveauRelation: NiveauRelation | null;
  proprietaireInterne: number | null;
  sourceInitiale: string | null;
  consentementMailing: boolean;
  dateConsentement: string | null;
  origineConsentement: string | null;
  notesGenerales: string | null;
  dernierContactDate: string | null;
  prochaineActionDate: string | null;
  actif: boolean;
  customData: Record<string, unknown>;
  dateCreation: string;
  dateMaj: string;
}

export type TypeOrganisation =
  | 'association'
  | 'collectivite'
  | 'etablissement_public'
  | 'universite_ecole'
  | 'laboratoire'
  | 'entreprise'
  | 'fondation'
  | 'media'
  | 'festival_lieu_culturel'
  | 'reseau'
  | 'autre';

export interface Organisation {
  idOrganisation: number;
  nomOrganisation: string;
  typeOrganisation: TypeOrganisation | null;
  siteWeb: string | null;
  territoire: string | null;
  ville: string | null;
  pays: string | null;
  description: string | null;
  statutRelation: string | null;
  referentInterne: number | null;
  potentielCollaboration: string | null;
  notes: string | null;
  actif: boolean;
  customData: Record<string, unknown>;
  dateCreation: string;
  dateMaj: string;
}

export interface Projet {
  idProjet: number;
  nomProjet: string;
  codeProjet: string;
  typeProjet: string | null;
  descriptionCourte: string | null;
  responsableInterne: number | null;
  coResponsable: number | null;
  phaseProjet: PhaseProjet | null;
  priorite: 'basse' | 'moyenne' | 'haute' | 'critique' | null;
  dateDebut: string | null;
  dateFin: string | null;
  publicsCibles: string | null;
  documentsReference: string | null;
  lienDossier: string | null;
  actif: boolean;
  customData: Record<string, unknown>;
  dateCreation: string;
  dateMaj: string;
}

export type StatutAction = 'a_faire' | 'en_cours' | 'fait' | 'annule';

export interface Action {
  idAction: number;
  titreAction: string;
  descriptionAction: string | null;
  typeAction: string;
  statutAction: StatutAction;
  priorite: 'basse' | 'moyenne' | 'haute' | 'critique' | null;
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  interactionSource: number | null;
  responsable: number | null;
  dateEcheance: string | null;
  dateRealisation: string | null;
  commentaireCloture: string | null;
  customData: Record<string, unknown>;
  dateCreation: string;
}

export interface Interaction {
  idInteraction: number;
  dateInteraction: string;
  typeInteraction: string;
  canal: string | null;
  contactPrincipal: number | null;
  organisationPrincipale: number | null;
  projetPrincipal: number | null;
  evenementAssocie: number | null;
  titreInteraction: string;
  resume: string | null;
  documentsEnvoyes: string | null;
  suiteADonner: string | null;
  responsableInterne: number | null;
  niveauPriorite: string | null;
  dateEcheanceSuivi: string | null;
  actionGeneree: boolean;
  origineEmail: string | null;
  emailMessageId: string | null;
  templateEmailUtilise: number | null;
  customData: Record<string, unknown>;
  dateCreation: string;
}
