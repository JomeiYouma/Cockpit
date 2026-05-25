import { query } from '../db/client';

/**
 * Recherche multi-entités utilisée par la palette globale (Cmd+K). Renvoie
 * un top-N par entité, sur ILIKE des champs identifiants. Une seule passe
 * SQL par entité, en parallèle côté caller.
 */

export interface ContactSearchHit {
  idContact: number;
  nomComplet: string;
  emailPrincipal: string | null;
}
export interface OrganisationSearchHit {
  idOrganisation: number;
  nomOrganisation: string;
  typeOrganisation: string | null;
}
export interface ProjetSearchHit {
  idProjet: number;
  nomProjet: string;
  codeProjet: string;
}
export interface TacheSearchHit {
  idTache: number;
  titreTache: string;
  statutTache: string;
}
export interface EvenementSearchHit {
  idEvenement: number;
  nomEvenement: string;
  dateDebut: string | null;
}
export interface DocumentSearchHit {
  idDocument: number;
  nom: string;
  categorie: string | null;
}
export interface EmailSearchHit {
  idThread: number;
  subject: string | null;
  accountEmail: string;
}

export const searchRepository = {
  contacts(pattern: string, limit: number): Promise<ContactSearchHit[]> {
    return query<ContactSearchHit>(
      `SELECT id_contact, nom_complet, email_principal
         FROM contacts
        WHERE actif = TRUE AND (nom_complet ILIKE $1 OR email_principal ILIKE $1)
        ORDER BY date_maj DESC LIMIT $2`,
      [pattern, limit],
    );
  },

  organisations(pattern: string, limit: number): Promise<OrganisationSearchHit[]> {
    return query<OrganisationSearchHit>(
      `SELECT id_organisation, nom_organisation, type_organisation
         FROM organisations
        WHERE actif = TRUE AND nom_organisation ILIKE $1
        ORDER BY date_maj DESC LIMIT $2`,
      [pattern, limit],
    );
  },

  projets(pattern: string, limit: number): Promise<ProjetSearchHit[]> {
    return query<ProjetSearchHit>(
      `SELECT id_projet, nom_projet, code_projet
         FROM projets
        WHERE nom_projet ILIKE $1 OR code_projet ILIKE $1
        ORDER BY date_maj DESC LIMIT $2`,
      [pattern, limit],
    );
  },

  taches(pattern: string, limit: number): Promise<TacheSearchHit[]> {
    return query<TacheSearchHit>(
      `SELECT id_tache, titre_tache, statut_tache
         FROM taches
        WHERE titre_tache ILIKE $1 OR description ILIKE $1
        ORDER BY date_creation DESC LIMIT $2`,
      [pattern, limit],
    );
  },

  evenements(pattern: string, limit: number): Promise<EvenementSearchHit[]> {
    return query<EvenementSearchHit>(
      `SELECT id_evenement, nom_evenement, date_debut
         FROM evenements
        WHERE nom_evenement ILIKE $1 OR lieu ILIKE $1
        ORDER BY date_debut DESC NULLS LAST LIMIT $2`,
      [pattern, limit],
    );
  },

  documents(pattern: string, limit: number): Promise<DocumentSearchHit[]> {
    return query<DocumentSearchHit>(
      `SELECT id_document, nom, categorie
         FROM documents
        WHERE nom ILIKE $1 OR nom_fichier ILIKE $1 OR description ILIKE $1
        ORDER BY date_creation DESC LIMIT $2`,
      [pattern, limit],
    );
  },

  /** Emails restreints aux comptes du user (multi-tenant safe). */
  emails(pattern: string, limit: number, userId: number): Promise<EmailSearchHit[]> {
    return query<EmailSearchHit>(
      `SELECT t.id_thread, t.subject, a.email AS account_email
         FROM email_threads t
         JOIN email_accounts a ON a.id_account = t.id_account
        WHERE a.id_user = $3 AND (t.subject ILIKE $1 OR t.snippet ILIKE $1)
        ORDER BY t.date_dernier DESC NULLS LAST LIMIT $2`,
      [pattern, limit, userId],
    );
  },
};
