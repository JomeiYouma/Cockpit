import { z } from 'zod';
import { actifFilterSchema, paginationSchema } from './common';

export const prioriteSchema = z.enum(['basse', 'moyenne', 'haute', 'critique']);

export const phaseProjetSchema = z.enum([
  'ideation',
  'cadrage',
  'actif',
  'pause',
  'bilan',
  'archive',
]);

const dateOnly = z.string().date();

export const createProjetSchema = z.object({
  nomProjet: z.string().min(1).max(200),
  codeProjet: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Doit être en kebab-case (minuscules, chiffres et tirets)'),
  typeProjet: z.string().max(100).optional(),
  descriptionCourte: z.string().max(1000).optional(),
  responsableInterne: z.number().int().positive().optional(),
  coResponsable: z.number().int().positive().optional(),
  phaseProjet: phaseProjetSchema.optional(),
  priorite: prioriteSchema.optional(),
  dateDebut: dateOnly.optional(),
  dateFin: dateOnly.optional(),
  publicsCibles: z.string().max(2000).optional(),
  documentsReference: z.string().max(2000).optional(),
  lienDossier: z.string().url().max(500).optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export const updateProjetSchema = z
  .object({
    nomProjet: z.string().min(1).max(200).optional(),
    typeProjet: z.string().max(100).nullable().optional(),
    descriptionCourte: z.string().max(1000).nullable().optional(),
    responsableInterne: z.number().int().positive().nullable().optional(),
    coResponsable: z.number().int().positive().nullable().optional(),
    phaseProjet: phaseProjetSchema.nullable().optional(),
    priorite: prioriteSchema.nullable().optional(),
    dateDebut: dateOnly.nullable().optional(),
    dateFin: dateOnly.nullable().optional(),
    publicsCibles: z.string().max(2000).nullable().optional(),
    documentsReference: z.string().max(2000).nullable().optional(),
    lienDossier: z.string().url().max(500).nullable().optional(),
    actif: z.boolean().optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listProjetsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  actif: actifFilterSchema,
});

export const codeParamSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
});
