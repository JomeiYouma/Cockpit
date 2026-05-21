import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { query, queryOne } from '../db/client';
import { paginationSchema } from '../schemas/common';
import {
  sansSuiviQuerySchema,
  recentesQuerySchema,
  categorieParamSchema,
} from '../schemas/vues';
import type { Contact } from '../domain/contact';
import type { Interaction } from '../domain/interaction';
import type { Tache } from '../domain/tache';
import type { PaginatedResult } from '../domain/common';

export const vuesRouter = Router();

vuesRouter.use(authRequired);

const CONTACT_COLS = `
  id_contact, prenom, nom, nom_complet, categorie, sous_categorie,
  email_principal, email_secondaire,
  telephone, fonction, organisation_principale, statut_contact,
  niveau_relation, source_initiale,
  consentement_mailing, date_consentement, origine_consentement,
  notes_generales, dernier_contact_date, prochaine_action_date,
  actif, date_creation, date_maj
`;

const INTERACTION_COLS = `
  id_interaction, date_interaction, type_interaction, canal,
  contact_principal, organisation_principale, projet_principal, evenement_associe,
  titre_interaction, resume, documents_envoyes, suite_a_donner,
  responsable_interne, niveau_priorite, date_echeance_suivi, tache_generee,
  origine_email, email_message_id, template_email_utilise, date_creation
`;

const TACHE_COLS = `
  id_tache, titre_tache, description, checklist, type_tache, statut_tache,
  priorite, parent_tache, contact_associe, organisation_associee, projet_associe,
  interaction_source, responsable, date_echeance, date_realisation,
  commentaire_cloture, date_creation
`;

async function paginate<T>(
  fromAndWhere: string,
  orderBy: string,
  params: unknown[],
  cols: string,
  page: number,
  pageSize: number,
): Promise<PaginatedResult<T>> {
  const totalRow = await queryOne<{ count: string }>(
    `SELECT count(*)::text AS count ${fromAndWhere}`,
    params,
  );
  const total = totalRow ? Number(totalRow.count) : 0;
  const offset = (page - 1) * pageSize;
  const items = await query<T>(
    `SELECT ${cols} ${fromAndWhere} ORDER BY ${orderBy} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, pageSize, offset],
  );
  return { items, page, pageSize, total };
}

// Contacts à qualifier
vuesRouter.get(
  '/contacts-a-qualifier',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Contact>(
        `FROM contacts WHERE actif = TRUE AND statut_contact = 'a_qualifier'`,
        `date_creation DESC`,
        [],
        CONTACT_COLS,
        page,
        pageSize,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// Contacts sans suivi depuis X mois (défaut : 6)
vuesRouter.get(
  '/contacts-sans-suivi',
  validate(sansSuiviQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize, moisInactivite } = req.query as unknown as {
        page: number;
        pageSize: number;
        moisInactivite: number;
      };
      const result = await paginate<Contact>(
        `FROM contacts
          WHERE actif = TRUE
            AND (dernier_contact_date IS NULL
                 OR dernier_contact_date < (CURRENT_DATE - ($1::int * interval '1 month'))::date)`,
        `dernier_contact_date NULLS FIRST, nom_complet ASC`,
        [moisInactivite],
        CONTACT_COLS,
        page,
        pageSize,
      );
      res.json({ ...result, moisInactivite });
    } catch (err) {
      next(err);
    }
  },
);

// Interactions récentes (X derniers jours, défaut : 30)
vuesRouter.get(
  '/interactions-recentes',
  validate(recentesQuerySchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize, jours } = req.query as unknown as {
        page: number;
        pageSize: number;
        jours: number;
      };
      const result = await paginate<Interaction>(
        `FROM interactions WHERE date_interaction >= (now() - ($1::int * interval '1 day'))`,
        `date_interaction DESC`,
        [jours],
        INTERACTION_COLS,
        page,
        pageSize,
      );
      res.json({ ...result, jours });
    } catch (err) {
      next(err);
    }
  },
);

// Tâches de la semaine courante (lun→dim ISO)
vuesRouter.get(
  '/taches-cette-semaine',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Tache>(
        `FROM taches
          WHERE statut_tache IN ('a_faire', 'en_cours')
            AND date_echeance BETWEEN date_trunc('week', CURRENT_DATE)::date
                                  AND (date_trunc('week', CURRENT_DATE) + interval '6 days')::date`,
        `date_echeance ASC, priorite DESC NULLS LAST`,
        [],
        TACHE_COLS,
        page,
        pageSize,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// Tâches en retard
vuesRouter.get(
  '/taches-en-retard',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Tache>(
        `FROM taches
          WHERE statut_tache IN ('a_faire', 'en_cours')
            AND date_echeance < CURRENT_DATE`,
        `date_echeance ASC`,
        [],
        TACHE_COLS,
        page,
        pageSize,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// Vues par catégorie de contact (pro / ami / famille / gaming / autre)
vuesRouter.get(
  '/par-categorie/:categorie',
  validate(categorieParamSchema, 'params'),
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { categorie } = req.params as unknown as { categorie: string };
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Contact>(
        `FROM contacts WHERE actif = TRUE AND categorie = $1::categorie_contact`,
        `nom_complet ASC`,
        [categorie],
        CONTACT_COLS,
        page,
        pageSize,
      );
      res.json({ kind: 'contacts', categorie, ...result });
    } catch (err) {
      next(err);
    }
  },
);
