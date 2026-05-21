import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

export const typeOrganisationSchema = z.enum([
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

export const createOrganisationSchema = z.object({
  nomOrganisation: z.string().min(1).max(300),
  typeOrganisation: typeOrganisationSchema.optional(),
  siteWeb: z.string().url().max(500).optional(),
  territoire: z.string().max(200).optional(),
  ville: z.string().max(200).optional(),
  pays: z.string().max(100).optional(),
  description: z.string().max(5000).optional(),
  statutRelation: z.string().max(100).optional(),
  referentInterne: z.number().int().positive().optional(),
  potentielCollaboration: z.string().max(2000).optional(),
  notes: z.string().max(10_000).optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export const updateOrganisationSchema = z
  .object({
    nomOrganisation: z.string().min(1).max(300).optional(),
    typeOrganisation: typeOrganisationSchema.nullable().optional(),
    siteWeb: z.string().url().max(500).nullable().optional(),
    territoire: z.string().max(200).nullable().optional(),
    ville: z.string().max(200).nullable().optional(),
    pays: z.string().max(100).nullable().optional(),
    description: z.string().max(5000).nullable().optional(),
    statutRelation: z.string().max(100).nullable().optional(),
    referentInterne: z.number().int().positive().nullable().optional(),
    potentielCollaboration: z.string().max(2000).nullable().optional(),
    notes: z.string().max(10_000).nullable().optional(),
    actif: z.boolean().optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listOrganisationsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  typeOrganisation: typeOrganisationSchema.optional(),
  actif: actifFilterSchema,
});

export const createOrganisationQuerySchema = z.object({
  force: z.coerce.boolean().default(false),
});
