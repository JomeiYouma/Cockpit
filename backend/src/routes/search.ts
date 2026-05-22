import { Router } from 'express';
import { z } from 'zod';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { pool } from '../config/db';
import { rowsToCamel } from '../lib/caseConvert';

export const searchRouter = Router();
searchRouter.use(authRequired);

const querySchema = z.object({
  q: z.string().min(1).max(200),
  limit: z.coerce.number().int().min(1).max(20).optional().default(5),
});

/**
 * Recherche multi-entités utilisée par la palette globale (Cmd+K).
 * Renvoie un top-N par entité, sur ILIKE des champs identifiants.
 */
searchRouter.get('/', validate(querySchema, 'query'), async (req, res, next) => {
  try {
    const { q, limit } = req.query as unknown as { q: string; limit: number };
    const pattern = `%${q}%`;
    const userId = req.user!.idUser;

    const [contacts, organisations, projets, taches, evenements, documents, emails] =
      await Promise.all([
        pool.query(
          `SELECT id_contact, nom_complet, email_principal
             FROM contacts
            WHERE actif = TRUE AND (nom_complet ILIKE $1 OR email_principal ILIKE $1)
            ORDER BY date_maj DESC LIMIT $2`,
          [pattern, limit],
        ),
        pool.query(
          `SELECT id_organisation, nom_organisation, type_organisation
             FROM organisations
            WHERE actif = TRUE AND nom_organisation ILIKE $1
            ORDER BY date_maj DESC LIMIT $2`,
          [pattern, limit],
        ),
        pool.query(
          `SELECT id_projet, nom_projet, code_projet
             FROM projets
            WHERE nom_projet ILIKE $1 OR code_projet ILIKE $1
            ORDER BY date_maj DESC LIMIT $2`,
          [pattern, limit],
        ),
        pool.query(
          `SELECT id_tache, titre_tache, statut_tache
             FROM taches
            WHERE titre_tache ILIKE $1 OR description ILIKE $1
            ORDER BY date_creation DESC LIMIT $2`,
          [pattern, limit],
        ),
        pool.query(
          `SELECT id_evenement, nom_evenement, date_debut
             FROM evenements
            WHERE nom_evenement ILIKE $1 OR lieu ILIKE $1
            ORDER BY date_debut DESC NULLS LAST LIMIT $2`,
          [pattern, limit],
        ),
        pool.query(
          `SELECT id_document, nom, categorie
             FROM documents
            WHERE nom ILIKE $1 OR nom_fichier ILIKE $1 OR description ILIKE $1
            ORDER BY date_creation DESC LIMIT $2`,
          [pattern, limit],
        ),
        pool.query(
          `SELECT t.id_thread, t.subject, a.email AS account_email
             FROM email_threads t
             JOIN email_accounts a ON a.id_account = t.id_account
            WHERE a.id_user = $3 AND (t.subject ILIKE $1 OR t.snippet ILIKE $1)
            ORDER BY t.date_dernier DESC NULLS LAST LIMIT $2`,
          [pattern, limit, userId],
        ),
      ]);

    res.json({
      contacts: rowsToCamel(contacts.rows),
      organisations: rowsToCamel(organisations.rows),
      projets: rowsToCamel(projets.rows),
      taches: rowsToCamel(taches.rows),
      evenements: rowsToCamel(evenements.rows),
      documents: rowsToCamel(documents.rows),
      emails: rowsToCamel(emails.rows),
    });
  } catch (err) {
    next(err);
  }
});
