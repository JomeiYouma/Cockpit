import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { publicLeadService } from '../services/publicLeadService';
import { logger } from '../config/logger';

export const publicRouter = Router();

// Pas d'auth sur ce router : c'est un endpoint exposé au monde.

const typeOrganisationSchema = z.enum([
  'association',
  'collectivite',
  'etablissement_public',
  'universite_ecole',
  'laboratoire',
  'entreprise',
  'fondation',
  'media',
  'festival_lieu_culturel',
  'reseau',
  'autre',
]);

const formulaireContactSchema = z
  .object({
    prenom: z.string().trim().min(1).max(150).optional(),
    nom: z.string().trim().min(1).max(150).optional(),
    emailPrincipal: z.string().trim().email().max(320),
    telephone: z.string().trim().max(50).optional(),
    fonction: z.string().trim().max(200).optional(),
    organisation: z
      .object({
        nomOrganisation: z.string().trim().min(1).max(300),
        typeOrganisation: typeOrganisationSchema.optional(),
        siteWeb: z.string().url().max(500).optional(),
        ville: z.string().trim().max(200).optional(),
        pays: z.string().trim().max(100).optional(),
      })
      .optional(),
    codeProjet: z
      .string()
      .trim()
      .min(1)
      .max(80)
      .regex(/^[a-z0-9-]+$/)
      .optional(),
    consentementMailing: z.boolean().optional(),
    segmentSendyId: z.string().trim().max(200).optional(),
    titreInteraction: z.string().trim().min(1).max(300).optional(),
    resume: z.string().trim().max(20_000).optional(),
    sourceInitiale: z.string().trim().max(200).optional(),
    // Honeypot : champ piégé. Les bots remplissent tout, les humains laissent vide.
    // Doit être caché côté formulaire (display:none + tabindex=-1 + autocomplete=off).
    _website: z.string().max(500).optional(),
  })
  .refine((v) => !!(v.prenom || v.nom), {
    message: 'prenom ou nom requis',
    path: ['prenom'],
  });

/**
 * POST /api/public/formulaire-contact
 *
 * Ingestion d'un lead depuis un formulaire site web. Sans authentification.
 * Anti-spam : honeypot (champ `_website`) + rate limiting au niveau du router.
 *
 * Toujours répond 200 même si le honeypot est tombé, pour ne pas donner
 * d'info aux bots.
 */
publicRouter.post(
  '/formulaire-contact',
  validate(formulaireContactSchema, 'body'),
  async (req, res, next) => {
    try {
      const input = req.body as z.infer<typeof formulaireContactSchema>;

      // Honeypot : si le champ piégé est rempli, on accepte silencieusement
      // sans rien faire en base. Le bot pense que ça a marché.
      if (input._website && input._website.trim().length > 0) {
        logger.warn(
          { ip: req.ip, email: input.emailPrincipal, honeypot: input._website },
          'Honeypot rempli — soumission ignorée',
        );
        res.status(200).json({ ok: true });
        return;
      }

      const result = await publicLeadService.process(input, req);

      res.status(200).json({
        ok: true,
        wasNew: result.wasNew,
        subscribed: result.subscribed,
        attachedToProjet: result.projetId !== null,
      });
    } catch (err) {
      next(err);
    }
  },
);

/** Health check public (utile pour les checks d'intégration du formulaire). */
publicRouter.get('/health', (_req, res) => {
  res.json({ ok: true });
});
