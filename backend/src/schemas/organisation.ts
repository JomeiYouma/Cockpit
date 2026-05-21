import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

export const typeOrganisationSchema = z.enum([
  'entreprise',
  'agence',
  'freelance',
  'asso',
  'collectivite',
  'equipe_gaming',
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
  referentInterne: z.number().int().positive().optional(),
  notes: z.string().max(10_000).optional(),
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
    referentInterne: z.number().int().positive().nullable().optional(),
    notes: z.string().max(10_000).nullable().optional(),
    actif: z.boolean().optional(),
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
