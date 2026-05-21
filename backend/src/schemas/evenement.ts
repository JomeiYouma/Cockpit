import { z } from 'zod';
import { paginationSchema } from './common';

const isoDate = z.string().date();

export const createEvenementSchema = z.object({
  nomEvenement: z.string().min(1).max(300),
  typeEvenement: z.string().max(100).optional(),
  dateDebut: isoDate.optional(),
  dateFin: isoDate.optional(),
  lieu: z.string().max(300).optional(),
  ville: z.string().max(200).optional(),
  organisateur: z.string().max(300).optional(),
  projetPrincipal: z.number().int().positive().optional(),
  objectifAtelier21: z.string().max(5000).optional(),
  documentsAEnvoyer: z.string().max(5000).optional(),
  bilanRapide: z.string().max(10_000).optional(),
  nombreContactsGeneres: z.number().int().min(0).optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export const updateEvenementSchema = z
  .object({
    nomEvenement: z.string().min(1).max(300).optional(),
    typeEvenement: z.string().max(100).nullable().optional(),
    dateDebut: isoDate.nullable().optional(),
    dateFin: isoDate.nullable().optional(),
    lieu: z.string().max(300).nullable().optional(),
    ville: z.string().max(200).nullable().optional(),
    organisateur: z.string().max(300).nullable().optional(),
    projetPrincipal: z.number().int().positive().nullable().optional(),
    objectifAtelier21: z.string().max(5000).nullable().optional(),
    documentsAEnvoyer: z.string().max(5000).nullable().optional(),
    bilanRapide: z.string().max(10_000).nullable().optional(),
    nombreContactsGeneres: z.number().int().min(0).optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listEvenementsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  projetPrincipal: z.coerce.number().int().positive().optional(),
  ville: z.string().max(200).optional(),
  dateDebutDu: isoDate.optional(),
  dateDebutAu: isoDate.optional(),
});

export const attachEvenementEquipeSchema = z.object({
  userInterne: z.number().int().positive(),
});

export const evenementLinkParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  linkId: z.coerce.number().int().positive(),
});
