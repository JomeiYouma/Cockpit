// Types DTO miroirs du backend Cockpit. À garder synchro avec backend/src/domain/*.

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

export type Priorite = 'basse' | 'moyenne' | 'haute' | 'critique';

export type StatutContact = 'actif' | 'inactif' | 'a_qualifier' | 'archive';

export type CategorieContact = 'pro' | 'ami' | 'famille' | 'gaming' | 'autre';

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
  | 'actif'
  | 'inactif'
  | 'archive';

export type TypeOrganisation =
  | 'entreprise'
  | 'agence'
  | 'freelance'
  | 'asso'
  | 'collectivite'
  | 'equipe_gaming'
  | 'autre';

export type RoleContactProjet =
  | 'client'
  | 'prospect'
  | 'prestataire'
  | 'collaborateur'
  | 'equipier'
  | 'organisateur'
  | 'participant'
  | 'contact'
  | 'autre';

export type TypeRelationOrganisationProjet =
  | 'client'
  | 'prestataire'
  | 'partenaire'
  | 'sponsor'
  | 'contact'
  | 'autre';

export type TypeInteraction =
  | 'mail_envoye'
  | 'mail_recu'
  | 'appel'
  | 'visio'
  | 'rencontre'
  | 'message'
  | 'autre';

export type CanalInteraction =
  | 'email'
  | 'telephone'
  | 'visio'
  | 'presentiel'
  | 'message'
  | 'autre';

export type OrigineEmail = 'gmail_manuel' | 'gmail_automatise' | 'autre';

export type TypeTache =
  | 'relancer'
  | 'envoyer_document'
  | 'planifier_reunion'
  | 'suivre'
  | 'decision_a_prendre'
  | 'autre';

export type StatutTache = 'a_faire' | 'en_cours' | 'fait' | 'annule';

export type RecurrenceTache = 'quotidienne' | 'hebdomadaire' | 'mensuelle';

export type TypeMessage =
  | 'presentation'
  | 'devis'
  | 'relance'
  | 'remerciement'
  | 'suivi'
  | 'envoi_ressources'
  | 'autre';

export interface Contact {
  idContact: number;
  prenom: string | null;
  nom: string | null;
  nomComplet: string;
  categorie: CategorieContact;
  sousCategorie: string | null;
  emailPrincipal: string | null;
  emailSecondaire: string | null;
  telephone: string | null;
  fonction: string | null;
  organisationPrincipale: number | null;
  statutContact: StatutContact;
  niveauRelation: NiveauRelation | null;
  sourceInitiale: string | null;
  consentementMailing: boolean;
  dateConsentement: string | null;
  origineConsentement: string | null;
  notesGenerales: string | null;
  dernierContactDate: string | null;
  prochaineActionDate: string | null;
  actif: boolean;
  dateCreation: string;
  dateMaj: string;
}

export interface Organisation {
  idOrganisation: number;
  nomOrganisation: string;
  typeOrganisation: TypeOrganisation | null;
  siteWeb: string | null;
  territoire: string | null;
  ville: string | null;
  pays: string | null;
  description: string | null;
  referentInterne: number | null;
  notes: string | null;
  actif: boolean;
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
  priorite: Priorite | null;
  dateDebut: string | null;
  dateFin: string | null;
  publicsCibles: string | null;
  lienDossier: string | null;
  actif: boolean;
  dateCreation: string;
  dateMaj: string;
}

export interface Tache {
  idTache: number;
  titreTache: string;
  description: string | null;
  checklist: string | null;
  typeTache: TypeTache;
  statutTache: StatutTache;
  priorite: Priorite | null;
  parentTache: number | null;
  contactAssocie: number | null;
  organisationAssociee: number | null;
  projetAssocie: number | null;
  interactionSource: number | null;
  responsable: number | null;
  dateEcheance: string | null;
  dateRealisation: string | null;
  commentaireCloture: string | null;
  recurrence: RecurrenceTache | null;
  dateCreation: string;
}

export interface Interaction {
  idInteraction: number;
  dateInteraction: string;
  typeInteraction: TypeInteraction;
  canal: CanalInteraction | null;
  contactPrincipal: number | null;
  organisationPrincipale: number | null;
  projetPrincipal: number | null;
  evenementAssocie: number | null;
  titreInteraction: string;
  resume: string | null;
  documentsEnvoyes: string | null;
  suiteADonner: string | null;
  responsableInterne: number | null;
  niveauPriorite: Priorite | null;
  dateEcheanceSuivi: string | null;
  tacheGeneree: boolean;
  origineEmail: OrigineEmail | null;
  emailMessageId: string | null;
  templateEmailUtilise: number | null;
  dateCreation: string;
}

export interface Evenement {
  idEvenement: number;
  nomEvenement: string;
  typeEvenement: string | null;
  dateDebut: string | null;
  dateFin: string | null;
  lieu: string | null;
  ville: string | null;
  organisateur: string | null;
  projetPrincipal: number | null;
  objectif: string | null;
  bilanRapide: string | null;
  nombreContactsGeneres: number;
  dateCreation: string;
}

export interface TemplateEmail {
  idTemplate: number;
  nomTemplate: string;
  projetAssocie: number | null;
  typeMessage: TypeMessage;
  objetEmail: string;
  corpsTemplate: string;
  lienDossier: string | null;
  pieceJointeReference: string | null;
  signatureType: string | null;
  actif: boolean;
  notesUsage: string | null;
  dateCreation: string;
  dateMaj: string;
}
