import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

export const statutContactSchema = z.enum([
  'nouveau',
  'a_qualifier',
  'qualifie',
  'partenaire_en_discussion',
  'partenaire_actif',
  'client_commanditaire',
  'financeur',
  'presse',
  'chercheur',
  'intervenant',
  'alumni',
  'inactif',
]);

export const niveauRelationSchema = z.enum(['froid', 'tiede', 'chaud', 'strategique']);

const isoDate = z.string().datetime({ offset: true }).or(z.string().date());

export const createContactSchema = z
  .object({
    prenom: z.string().min(1).max(150).optional(),
    nom: z.string().min(1).max(150).optional(),
    emailPrincipal: z.string().email().max(320).optional(),
    emailSecondaire: z.string().email().max(320).optional(),
    telephone: z.string().max(50).optional(),
    fonction: z.string().max(200).optional(),
    organisationPrincipale: z.number().int().positive().optional(),
    statutContact: statutContactSchema.optional(),
    niveauRelation: niveauRelationSchema.optional(),
    proprietaireInterne: z.number().int().positive().optional(),
    sourceInitiale: z.string().max(200).optional(),
    consentementMailing: z.boolean().optional(),
    dateConsentement: z.string().datetime({ offset: true }).optional(),
    origineConsentement: z.string().max(200).optional(),
    notesGenerales: z.string().max(10_000).optional(),
    dernierContactDate: isoDate.optional(),
    prochaineActionDate: isoDate.optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => !!(v.prenom || v.nom || v.emailPrincipal), {
    message: 'Au moins un de prenom, nom ou emailPrincipal doit être fourni',
  });

export const updateContactSchema = z
  .object({
    prenom: z.string().min(1).max(150).nullable().optional(),
    nom: z.string().min(1).max(150).nullable().optional(),
    emailPrincipal: z.string().email().max(320).nullable().optional(),
    emailSecondaire: z.string().email().max(320).nullable().optional(),
    telephone: z.string().max(50).nullable().optional(),
    fonction: z.string().max(200).nullable().optional(),
    organisationPrincipale: z.number().int().positive().nullable().optional(),
    statutContact: statutContactSchema.optional(),
    niveauRelation: niveauRelationSchema.nullable().optional(),
    proprietaireInterne: z.number().int().positive().nullable().optional(),
    sourceInitiale: z.string().max(200).nullable().optional(),
    consentementMailing: z.boolean().optional(),
    dateConsentement: z.string().datetime({ offset: true }).nullable().optional(),
    origineConsentement: z.string().max(200).nullable().optional(),
    notesGenerales: z.string().max(10_000).nullable().optional(),
    dernierContactDate: isoDate.nullable().optional(),
    prochaineActionDate: isoDate.nullable().optional(),
    actif: z.boolean().optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listContactsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  statutContact: statutContactSchema.optional(),
  organisationPrincipale: z.coerce.number().int().positive().optional(),
  proprietaireInterne: z.coerce.number().int().positive().optional(),
  consentementMailing: z.coerce.boolean().optional(),
  actif: actifFilterSchema,
});

export const createContactQuerySchema = z.object({
  force: z.coerce.boolean().default(false),
});
