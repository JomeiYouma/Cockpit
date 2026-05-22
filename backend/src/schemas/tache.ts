import { z } from 'zod';
import { paginationSchema } from './common';
import { prioriteSchema } from './projet';

export const typeTacheSchema = z.enum([
  'relancer',
  'envoyer_document',
  'planifier_reunion',
  'suivre',
  'decision_a_prendre',
  'autre',
]);

export const statutTacheSchema = z.enum(['a_faire', 'en_cours', 'fait', 'annule']);

export const recurrenceTacheSchema = z.enum([
  'quotidienne',
  'hebdomadaire',
  'mensuelle',
]);

const isoDateTime = z.string().datetime({ offset: true });
const isoDate = z.string().date();

export const createTacheSchema = z.object({
  titreTache: z.string().min(1).max(300),
  description: z.string().max(20_000).optional(),
  checklist: z.string().max(50_000).optional(),
  typeTache: typeTacheSchema.optional(),
  statutTache: statutTacheSchema.optional(),
  priorite: prioriteSchema.optional(),
  parentTache: z.number().int().positive().optional(),
  contactAssocie: z.number().int().positive().optional(),
  organisationAssociee: z.number().int().positive().optional(),
  projetAssocie: z.number().int().positive().optional(),
  interactionSource: z.number().int().positive().optional(),
  responsable: z.number().int().positive().optional(),
  dateEcheance: isoDate.optional(),
  dateRealisation: isoDateTime.optional(),
  commentaireCloture: z.string().max(5000).optional(),
  recurrence: recurrenceTacheSchema.optional(),
});

export const updateTacheSchema = z
  .object({
    titreTache: z.string().min(1).max(300).optional(),
    description: z.string().max(20_000).nullable().optional(),
    checklist: z.string().max(50_000).nullable().optional(),
    typeTache: typeTacheSchema.optional(),
    statutTache: statutTacheSchema.optional(),
    priorite: prioriteSchema.nullable().optional(),
    parentTache: z.number().int().positive().nullable().optional(),
    contactAssocie: z.number().int().positive().nullable().optional(),
    organisationAssociee: z.number().int().positive().nullable().optional(),
    projetAssocie: z.number().int().positive().nullable().optional(),
    interactionSource: z.number().int().positive().nullable().optional(),
    responsable: z.number().int().positive().nullable().optional(),
    dateEcheance: isoDate.nullable().optional(),
    dateRealisation: isoDateTime.nullable().optional(),
    commentaireCloture: z.string().max(5000).nullable().optional(),
    recurrence: recurrenceTacheSchema.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listTachesQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  statutTache: statutTacheSchema.optional(),
  typeTache: typeTacheSchema.optional(),
  parentTache: z.coerce.number().int().min(0).optional(),
  contactAssocie: z.coerce.number().int().positive().optional(),
  organisationAssociee: z.coerce.number().int().positive().optional(),
  projetAssocie: z.coerce.number().int().positive().optional(),
  responsable: z.coerce.number().int().positive().optional(),
  enRetard: z.coerce.boolean().optional(),
  echeanceDu: isoDate.optional(),
  echeanceAu: isoDate.optional(),
});
