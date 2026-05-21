import { z } from 'zod';

export const typeRelationOrganisationProjetSchema = z.enum([
  'partenaire',
  'financeur',
  'lieu_accueil',
  'client',
  'commanditaire',
  'partenaire_scientifique',
  'diffuseur',
  'sponsor',
  'presse',
  'reseau',
]);

export const statutRelationOrganisationProjetSchema = z.enum([
  'prospect',
  'contact_etabli',
  'partenaire_actif',
  'partenaire_inactif',
  'archive',
]);

export const attachOrganisationProjetSchema = z.object({
  organisation: z.number().int().positive(),
  typeRelation: typeRelationOrganisationProjetSchema.optional(),
  statutRelation: statutRelationOrganisationProjetSchema.optional(),
  notes: z.string().max(5000).optional(),
});

export const updateOrganisationProjetSchema = z
  .object({
    typeRelation: typeRelationOrganisationProjetSchema.nullable().optional(),
    statutRelation: statutRelationOrganisationProjetSchema.nullable().optional(),
    notes: z.string().max(5000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });
