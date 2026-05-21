import { z } from 'zod';

export const roleContactProjetSchema = z.enum([
  'partenaire_potentiel',
  'partenaire_actif',
  'prescripteur',
  'commanditaire',
  'financeur',
  'intervenant',
  'chercheur',
  'participant',
  'presse',
  'diffuseur',
]);

export const niveauInteretSchema = z.enum(['faible', 'moyen', 'fort', 'partenaire']);

export const statutLienContactProjetSchema = z.enum([
  'prospect',
  'actif',
  'inactif',
  'archive',
]);

export const attachContactProjetSchema = z.object({
  contact: z.number().int().positive(),
  roleDansProjet: roleContactProjetSchema.optional(),
  niveauInteret: niveauInteretSchema.optional(),
  statutLien: statutLienContactProjetSchema.optional(),
  notes: z.string().max(5000).optional(),
});

export const updateContactProjetSchema = z
  .object({
    roleDansProjet: roleContactProjetSchema.nullable().optional(),
    niveauInteret: niveauInteretSchema.nullable().optional(),
    statutLien: statutLienContactProjetSchema.nullable().optional(),
    notes: z.string().max(5000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const linkIdsParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  linkId: z.coerce.number().int().positive(),
});

export const projetIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
