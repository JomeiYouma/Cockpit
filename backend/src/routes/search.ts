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

interface ContactHit {
  idContact: number;
  nomComplet: string;
  emailPrincipal: string | null;
}
interface OrganisationHit {
  idOrganisation: number;
  nomOrganisation: string;
  typeOrganisation: string | null;
}
interface ProjetHit {
  idProjet: number;
  nomProjet: string;
  codeProjet: string;
}

/**
 * Recherche multi-entités utilisée par la palette globale (Cmd+K).
 * Renvoie un top-N par entité, sur ILIKE des champs identifiants.
 */
searchRouter.get('/', validate(querySchema, 'query'), async (req, res, next) => {
  try {
    const { q, limit } = req.query as unknown as { q: string; limit: number };
    const pattern = `%${q}%`;

    const [contactsRes, orgasRes, projetsRes] = await Promise.all([
      pool.query(
        `SELECT id_contact, nom_complet, email_principal
           FROM contacts
          WHERE actif = TRUE
            AND (nom_complet ILIKE $1 OR email_principal ILIKE $1)
          ORDER BY date_maj DESC
          LIMIT $2`,
        [pattern, limit],
      ),
      pool.query(
        `SELECT id_organisation, nom_organisation, type_organisation
           FROM organisations
          WHERE actif = TRUE
            AND nom_organisation ILIKE $1
          ORDER BY date_maj DESC
          LIMIT $2`,
        [pattern, limit],
      ),
      pool.query(
        `SELECT id_projet, nom_projet, code_projet
           FROM projets
          WHERE nom_projet ILIKE $1 OR code_projet ILIKE $1
          ORDER BY date_maj DESC
          LIMIT $2`,
        [pattern, limit],
      ),
    ]);

    res.json({
      contacts: rowsToCamel<ContactHit>(contactsRes.rows),
      organisations: rowsToCamel<OrganisationHit>(orgasRes.rows),
      projets: rowsToCamel<ProjetHit>(projetsRes.rows),
    });
  } catch (err) {
    next(err);
  }
});
