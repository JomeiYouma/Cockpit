import { Router } from 'express';
import { authRequired } from '../middleware/authRequired';
import { validate } from '../middleware/validate';
import { query, queryOne } from '../db/client';
import { paginationSchema } from '../schemas/common';
import {
  sansSuiviQuerySchema,
  recentesQuerySchema,
  metierParamSchema,
} from '../schemas/vues';
import { ValidationError } from '../lib/errors';
import type { Contact } from '../domain/contact';
import type { Organisation } from '../domain/organisation';
import type { Interaction } from '../domain/interaction';
import type { Action } from '../domain/action';
import type { PaginatedResult } from '../domain/common';

export const vuesRouter = Router();

vuesRouter.use(authRequired);

const CONTACT_COLS = `
  id_contact, prenom, nom, nom_complet, email_principal, email_secondaire,
  telephone, fonction, organisation_principale, statut_contact,
  niveau_relation, proprietaire_interne, source_initiale,
  consentement_mailing, date_consentement, origine_consentement,
  notes_generales, dernier_contact_date, prochaine_action_date,
  actif, date_creation, date_maj
`;

const ORGANISATION_COLS = `
  id_organisation, nom_organisation, type_organisation, site_web,
  territoire, ville, pays, description, statut_relation,
  referent_interne, potentiel_collaboration, notes, actif,
  date_creation, date_maj
`;

const INTERACTION_COLS = `
  id_interaction, date_interaction, type_interaction, canal,
  contact_principal, organisation_principale, projet_principal, evenement_associe,
  titre_interaction, resume, documents_envoyes, suite_a_donner,
  responsable_interne, niveau_priorite, date_echeance_suivi, action_generee,
  origine_email, email_message_id, template_email_utilise, date_creation
`;

const ACTION_COLS = `
  id_action, titre_action, description_action, type_action, statut_action,
  priorite, contact_associe, organisation_associee, projet_associe,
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

// =========================================================
// Contacts à qualifier : statut IN (nouveau, a_qualifier), actifs
// =========================================================
vuesRouter.get(
  '/contacts-a-qualifier',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Contact>(
        `FROM contacts WHERE actif = TRUE AND statut_contact IN ('nouveau', 'a_qualifier')`,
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

// =========================================================
// Contacts sans suivi depuis X mois (défaut : 6)
// =========================================================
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

// =========================================================
// Interactions récentes (X derniers jours, défaut : 30)
// =========================================================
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

// =========================================================
// Actions de la semaine courante (lun→dim ISO)
// =========================================================
vuesRouter.get(
  '/actions-cette-semaine',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Action>(
        `FROM actions
          WHERE statut_action IN ('a_faire', 'en_cours')
            AND date_echeance BETWEEN date_trunc('week', CURRENT_DATE)::date
                                  AND (date_trunc('week', CURRENT_DATE) + interval '6 days')::date`,
        `date_echeance ASC, priorite DESC NULLS LAST`,
        [],
        ACTION_COLS,
        page,
        pageSize,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// =========================================================
// Actions en retard (alias propre du filtre enRetard sur /api/actions)
// =========================================================
vuesRouter.get(
  '/actions-en-retard',
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const result = await paginate<Action>(
        `FROM actions
          WHERE statut_action IN ('a_faire', 'en_cours')
            AND date_echeance < CURRENT_DATE`,
        `date_echeance ASC`,
        [],
        ACTION_COLS,
        page,
        pageSize,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  },
);

// =========================================================
// Vues par métier (contacts ou orgs selon le métier demandé)
// =========================================================
type MetierMapping =
  | { kind: 'contact'; statut: string }
  | { kind: 'organisation'; type: string };

const METIER_MAP: Record<string, MetierMapping> = {
  presse: { kind: 'contact', statut: 'presse' },
  financeurs: { kind: 'contact', statut: 'financeur' },
  chercheurs: { kind: 'contact', statut: 'chercheur' },
  intervenants: { kind: 'contact', statut: 'intervenant' },
  collectivites: { kind: 'organisation', type: 'collectivite' },
  universites: { kind: 'organisation', type: 'universite_ecole' },
  festivals: { kind: 'organisation', type: 'festival_lieu_culturel' },
  medias: { kind: 'organisation', type: 'media' },
  laboratoires: { kind: 'organisation', type: 'laboratoire' },
  entreprises: { kind: 'organisation', type: 'entreprise' },
  fondations: { kind: 'organisation', type: 'fondation' },
};

vuesRouter.get(
  '/par-metier/:metier',
  validate(metierParamSchema, 'params'),
  validate(paginationSchema, 'query'),
  async (req, res, next) => {
    try {
      const { metier } = req.params as unknown as { metier: string };
      const { page, pageSize } = req.query as unknown as { page: number; pageSize: number };
      const mapping = METIER_MAP[metier];
      if (!mapping) throw new ValidationError(`Métier inconnu : ${metier}`);

      if (mapping.kind === 'contact') {
        const result = await paginate<Contact>(
          `FROM contacts WHERE actif = TRUE AND statut_contact = $1`,
          `nom_complet ASC`,
          [mapping.statut],
          CONTACT_COLS,
          page,
          pageSize,
        );
        res.json({ kind: 'contacts', metier, ...result });
        return;
      }

      const result = await paginate<Organisation>(
        `FROM organisations WHERE actif = TRUE AND type_organisation = $1`,
        `nom_organisation ASC`,
        [mapping.type],
        ORGANISATION_COLS,
        page,
        pageSize,
      );
      res.json({ kind: 'organisations', metier, ...result });
    } catch (err) {
      next(err);
    }
  },
);
