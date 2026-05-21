import { z } from 'zod';
import { paginationSchema } from './common';
import { prioriteSchema } from './projet';

export const typeActionSchema = z.enum([
  'envoyer_documentation',
  'relancer',
  'proposer_visio',
  'envoyer_devis',
  'envoyer_convention',
  'transmettre_cr',
  'demander_retour',
  'ajouter_newsletter',
  'planifier_reunion',
  'mise_en_relation',
  'autre',
]);

export const statutActionSchema = z.enum(['a_faire', 'en_cours', 'fait', 'annule']);

const isoDateTime = z.string().datetime({ offset: true });
const isoDate = z.string().date();

export const createActionSchema = z.object({
  titreAction: z.string().min(1).max(300),
  descriptionAction: z.string().max(10_000).optional(),
  typeAction: typeActionSchema,
  statutAction: statutActionSchema.optional(),
  priorite: prioriteSchema.optional(),
  contactAssocie: z.number().int().positive().optional(),
  organisationAssociee: z.number().int().positive().optional(),
  projetAssocie: z.number().int().positive().optional(),
  interactionSource: z.number().int().positive().optional(),
  responsable: z.number().int().positive().optional(),
  dateEcheance: isoDate.optional(),
  dateRealisation: isoDateTime.optional(),
  commentaireCloture: z.string().max(5000).optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export const updateActionSchema = z
  .object({
    titreAction: z.string().min(1).max(300).optional(),
    descriptionAction: z.string().max(10_000).nullable().optional(),
    typeAction: typeActionSchema.optional(),
    statutAction: statutActionSchema.optional(),
    priorite: prioriteSchema.nullable().optional(),
    contactAssocie: z.number().int().positive().nullable().optional(),
    organisationAssociee: z.number().int().positive().nullable().optional(),
    projetAssocie: z.number().int().positive().nullable().optional(),
    interactionSource: z.number().int().positive().nullable().optional(),
    responsable: z.number().int().positive().nullable().optional(),
    dateEcheance: isoDate.nullable().optional(),
    dateRealisation: isoDateTime.nullable().optional(),
    commentaireCloture: z.string().max(5000).nullable().optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listActionsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  statutAction: statutActionSchema.optional(),
  typeAction: typeActionSchema.optional(),
  contactAssocie: z.coerce.number().int().positive().optional(),
  organisationAssociee: z.coerce.number().int().positive().optional(),
  projetAssocie: z.coerce.number().int().positive().optional(),
  responsable: z.coerce.number().int().positive().optional(),
  enRetard: z.coerce.boolean().optional(),
  echeanceDu: isoDate.optional(),
  echeanceAu: isoDate.optional(),
});
