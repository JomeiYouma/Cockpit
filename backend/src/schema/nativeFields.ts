/**
 * Métadonnées des champs natifs (= colonnes DB en dur) de chaque entité.
 * Le frontend les lit pour rendre les formulaires/fiches ; l'admin peut
 * surcharger label/visible/required/ordre via `entity_schemas.field_overrides`.
 *
 * `editable=false` signifie que le champ est géré automatiquement (id, dates
 * système, etc.) — pas exposé en formulaire.
 */

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'email'
  | 'url'
  | 'tel'
  | 'select'
  | 'ref'; // référence FK (id_user, id_organisation, etc.)

export interface NativeField {
  key: string; // camelCase, identique à la propriété JSON renvoyée par l'API
  label: string;
  type: FieldType;
  required?: boolean;
  options?: readonly string[]; // pour type=select
  refTo?: 'users' | 'contacts' | 'organisations' | 'projets' | 'evenements'; // pour type=ref
  editable?: boolean; // false = système (id, dateCreation, dateMaj…)
  ordre: number;
}

export type EntityType =
  | 'contacts'
  | 'organisations'
  | 'projets'
  | 'interactions'
  | 'actions'
  | 'evenements';

export const ENTITY_TYPES: EntityType[] = [
  'contacts',
  'organisations',
  'projets',
  'interactions',
  'actions',
  'evenements',
];

export const ENTITY_LABELS: Record<EntityType, string> = {
  contacts: 'Contacts',
  organisations: 'Organisations',
  projets: 'Projets',
  interactions: 'Interactions',
  actions: 'Actions',
  evenements: 'Événements',
};

const CONTACTS: NativeField[] = [
  { key: 'idContact', label: 'ID', type: 'number', editable: false, ordre: 0 },
  { key: 'prenom', label: 'Prénom', type: 'text', ordre: 10 },
  { key: 'nom', label: 'Nom', type: 'text', ordre: 20 },
  { key: 'nomComplet', label: 'Nom complet', type: 'text', required: true, ordre: 30 },
  { key: 'emailPrincipal', label: 'Email principal', type: 'email', ordre: 40 },
  { key: 'emailSecondaire', label: 'Email secondaire', type: 'email', ordre: 50 },
  { key: 'telephone', label: 'Téléphone', type: 'tel', ordre: 60 },
  { key: 'fonction', label: 'Fonction', type: 'text', ordre: 70 },
  { key: 'organisationPrincipale', label: 'Organisation', type: 'ref', refTo: 'organisations', ordre: 80 },
  {
    key: 'statutContact',
    label: 'Statut',
    type: 'select',
    options: ['nouveau', 'a_qualifier', 'qualifie', 'actif', 'en_pause', 'archive'],
    required: true,
    ordre: 90,
  },
  {
    key: 'niveauRelation',
    label: 'Niveau de relation',
    type: 'select',
    options: ['froid', 'tiede', 'chaud', 'partenaire'],
    ordre: 100,
  },
  {
    key: 'proprietaireInterne',
    label: 'Propriétaire interne',
    type: 'ref',
    refTo: 'users',
    ordre: 110,
  },
  { key: 'sourceInitiale', label: 'Source initiale', type: 'text', ordre: 120 },
  { key: 'consentementMailing', label: 'Consentement mailing', type: 'boolean', ordre: 130 },
  { key: 'dateConsentement', label: 'Date consentement', type: 'date', ordre: 140 },
  { key: 'origineConsentement', label: 'Origine consentement', type: 'text', ordre: 150 },
  { key: 'notesGenerales', label: 'Notes', type: 'textarea', ordre: 160 },
  { key: 'dernierContactDate', label: 'Dernier contact', type: 'date', editable: false, ordre: 170 },
  { key: 'prochaineActionDate', label: 'Prochaine action', type: 'date', editable: false, ordre: 180 },
  { key: 'actif', label: 'Actif', type: 'boolean', ordre: 190 },
  { key: 'dateCreation', label: 'Date création', type: 'datetime', editable: false, ordre: 1000 },
  { key: 'dateMaj', label: 'Date MAJ', type: 'datetime', editable: false, ordre: 1010 },
];

const ORGANISATIONS: NativeField[] = [
  { key: 'idOrganisation', label: 'ID', type: 'number', editable: false, ordre: 0 },
  { key: 'nomOrganisation', label: "Nom de l'organisation", type: 'text', required: true, ordre: 10 },
  {
    key: 'typeOrganisation',
    label: 'Type',
    type: 'select',
    options: [
      'association', 'collectivite', 'etablissement_public', 'universite_ecole',
      'laboratoire', 'entreprise', 'fondation', 'media', 'festival_lieu_culturel',
      'reseau', 'autre',
    ],
    ordre: 20,
  },
  { key: 'siteWeb', label: 'Site web', type: 'url', ordre: 30 },
  { key: 'territoire', label: 'Territoire', type: 'text', ordre: 40 },
  { key: 'ville', label: 'Ville', type: 'text', ordre: 50 },
  { key: 'pays', label: 'Pays', type: 'text', ordre: 60 },
  { key: 'description', label: 'Description', type: 'textarea', ordre: 70 },
  { key: 'statutRelation', label: 'Statut relation', type: 'text', ordre: 80 },
  { key: 'referentInterne', label: 'Référent interne', type: 'ref', refTo: 'users', ordre: 90 },
  { key: 'potentielCollaboration', label: 'Potentiel collaboration', type: 'text', ordre: 100 },
  { key: 'notes', label: 'Notes', type: 'textarea', ordre: 110 },
  { key: 'actif', label: 'Actif', type: 'boolean', ordre: 120 },
  { key: 'dateCreation', label: 'Date création', type: 'datetime', editable: false, ordre: 1000 },
  { key: 'dateMaj', label: 'Date MAJ', type: 'datetime', editable: false, ordre: 1010 },
];

const PROJETS: NativeField[] = [
  { key: 'idProjet', label: 'ID', type: 'number', editable: false, ordre: 0 },
  { key: 'nomProjet', label: 'Nom du projet', type: 'text', required: true, ordre: 10 },
  { key: 'codeProjet', label: 'Code', type: 'text', required: true, ordre: 20 },
  { key: 'typeProjet', label: 'Type', type: 'text', ordre: 30 },
  { key: 'descriptionCourte', label: 'Description', type: 'textarea', ordre: 40 },
  { key: 'responsableInterne', label: 'Responsable', type: 'ref', refTo: 'users', ordre: 50 },
  { key: 'coResponsable', label: 'Co-responsable', type: 'ref', refTo: 'users', ordre: 60 },
  {
    key: 'phaseProjet',
    label: 'Phase',
    type: 'select',
    options: ['ideation', 'cadrage', 'actif', 'pause', 'bilan', 'archive'],
    ordre: 70,
  },
  {
    key: 'priorite',
    label: 'Priorité',
    type: 'select',
    options: ['basse', 'moyenne', 'haute', 'critique'],
    ordre: 80,
  },
  { key: 'dateDebut', label: 'Date début', type: 'date', ordre: 90 },
  { key: 'dateFin', label: 'Date fin', type: 'date', ordre: 100 },
  { key: 'publicsCibles', label: 'Publics cibles', type: 'textarea', ordre: 110 },
  { key: 'dateCreation', label: 'Date création', type: 'datetime', editable: false, ordre: 1000 },
  { key: 'dateMaj', label: 'Date MAJ', type: 'datetime', editable: false, ordre: 1010 },
];

const INTERACTIONS: NativeField[] = [
  { key: 'idInteraction', label: 'ID', type: 'number', editable: false, ordre: 0 },
  { key: 'dateInteraction', label: 'Date', type: 'datetime', required: true, ordre: 10 },
  { key: 'typeInteraction', label: "Type d'interaction", type: 'text', required: true, ordre: 20 },
  { key: 'canal', label: 'Canal', type: 'text', ordre: 30 },
  { key: 'contactPrincipal', label: 'Contact principal', type: 'ref', refTo: 'contacts', ordre: 40 },
  { key: 'organisationPrincipale', label: 'Organisation', type: 'ref', refTo: 'organisations', ordre: 50 },
  { key: 'projetPrincipal', label: 'Projet', type: 'ref', refTo: 'projets', ordre: 60 },
  { key: 'evenementAssocie', label: 'Événement', type: 'ref', refTo: 'evenements', ordre: 70 },
  { key: 'titreInteraction', label: 'Titre', type: 'text', required: true, ordre: 80 },
  { key: 'resume', label: 'Résumé', type: 'textarea', ordre: 90 },
  { key: 'documentsEnvoyes', label: 'Documents envoyés', type: 'textarea', ordre: 100 },
  { key: 'suiteADonner', label: 'Suite à donner', type: 'textarea', ordre: 110 },
  { key: 'responsableInterne', label: 'Responsable', type: 'ref', refTo: 'users', ordre: 120 },
  { key: 'niveauPriorite', label: 'Priorité', type: 'text', ordre: 130 },
  { key: 'dateEcheanceSuivi', label: 'Échéance suivi', type: 'date', ordre: 140 },
];

const ACTIONS: NativeField[] = [
  { key: 'idAction', label: 'ID', type: 'number', editable: false, ordre: 0 },
  { key: 'titreAction', label: 'Titre', type: 'text', required: true, ordre: 10 },
  { key: 'descriptionAction', label: 'Description', type: 'textarea', ordre: 20 },
  {
    key: 'typeAction',
    label: 'Type',
    type: 'select',
    options: [
      'envoyer_documentation', 'relancer', 'proposer_visio', 'envoyer_devis',
      'envoyer_convention', 'transmettre_cr', 'demander_retour', 'ajouter_newsletter',
      'planifier_reunion', 'mise_en_relation', 'autre',
    ],
    required: true,
    ordre: 30,
  },
  {
    key: 'statutAction',
    label: 'Statut',
    type: 'select',
    options: ['a_faire', 'en_cours', 'fait', 'annule'],
    ordre: 40,
  },
  {
    key: 'priorite',
    label: 'Priorité',
    type: 'select',
    options: ['basse', 'moyenne', 'haute', 'critique'],
    ordre: 50,
  },
  { key: 'contactAssocie', label: 'Contact', type: 'ref', refTo: 'contacts', ordre: 60 },
  { key: 'organisationAssociee', label: 'Organisation', type: 'ref', refTo: 'organisations', ordre: 70 },
  { key: 'projetAssocie', label: 'Projet', type: 'ref', refTo: 'projets', ordre: 80 },
  { key: 'responsable', label: 'Responsable', type: 'ref', refTo: 'users', ordre: 90 },
  { key: 'dateEcheance', label: 'Échéance', type: 'date', ordre: 100 },
  { key: 'dateRealisation', label: 'Date réalisation', type: 'datetime', ordre: 110 },
  { key: 'commentaireCloture', label: 'Commentaire clôture', type: 'textarea', ordre: 120 },
  { key: 'dateCreation', label: 'Date création', type: 'datetime', editable: false, ordre: 1000 },
];

const EVENEMENTS: NativeField[] = [
  { key: 'idEvenement', label: 'ID', type: 'number', editable: false, ordre: 0 },
  { key: 'nomEvenement', label: 'Nom', type: 'text', required: true, ordre: 10 },
  { key: 'typeEvenement', label: 'Type', type: 'text', ordre: 20 },
  { key: 'dateDebut', label: 'Date début', type: 'date', ordre: 30 },
  { key: 'dateFin', label: 'Date fin', type: 'date', ordre: 35 },
  { key: 'lieu', label: 'Lieu', type: 'text', ordre: 40 },
  { key: 'ville', label: 'Ville', type: 'text', ordre: 45 },
  { key: 'organisateur', label: 'Organisateur', type: 'text', ordre: 50 },
  { key: 'projetPrincipal', label: 'Projet associé', type: 'ref', refTo: 'projets', ordre: 60 },
  { key: 'objectifAtelier21', label: "Objectif Atelier 21", type: 'textarea', ordre: 70 },
  { key: 'documentsAEnvoyer', label: 'Documents à envoyer', type: 'textarea', ordre: 80 },
  { key: 'bilanRapide', label: 'Bilan rapide', type: 'textarea', ordre: 90 },
  { key: 'nombreContactsGeneres', label: 'Nombre de contacts générés', type: 'number', ordre: 100 },
  { key: 'dateCreation', label: 'Date création', type: 'datetime', editable: false, ordre: 1000 },
];

export const NATIVE_FIELDS: Record<EntityType, readonly NativeField[]> = {
  contacts: CONTACTS,
  organisations: ORGANISATIONS,
  projets: PROJETS,
  interactions: INTERACTIONS,
  actions: ACTIONS,
  evenements: EVENEMENTS,
};
