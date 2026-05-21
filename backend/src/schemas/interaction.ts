import { z } from 'zod';
import { paginationSchema } from './common';
import { prioriteSchema } from './projet';

export const typeInteractionSchema = z.enum([
  'rencontre_evenement',
  'mail_envoye',
  'mail_recu',
  'appel',
  'visio',
  'reunion_physique',
  'envoi_dossier',
  'relance',
  'devis',
  'proposition',
  'reponse_aap',
  'mise_en_relation',
  'atelier',
  'conference',
  'autre',
]);

export const canalInteractionSchema = z.enum([
  'email',
  'telephone',
  'visio',
  'presentiel',
  'formulaire',
  'autre',
]);

export const origineEmailSchema = z.enum([
  'gmail_manuel',
  'gmail_automatise',
  'sendy_newsletter',
  'autre',
]);

const isoDateTime = z.string().datetime({ offset: true });
const isoDate = z.string().date();

export const createInteractionSchema = z.object({
  dateInteraction: isoDateTime,
  typeInteraction: typeInteractionSchema,
  canal: canalInteractionSchema.optional(),
  contactPrincipal: z.number().int().positive().optional(),
  organisationPrincipale: z.number().int().positive().optional(),
  projetPrincipal: z.number().int().positive().optional(),
  evenementAssocie: z.number().int().positive().optional(),
  titreInteraction: z.string().min(1).max(300),
  resume: z.string().max(20_000).optional(),
  documentsEnvoyes: z.string().max(2000).optional(),
  suiteADonner: z.string().max(2000).optional(),
  responsableInterne: z.number().int().positive().optional(),
  niveauPriorite: prioriteSchema.optional(),
  dateEcheanceSuivi: isoDate.optional(),
  origineEmail: origineEmailSchema.optional(),
  emailMessageId: z.string().max(500).optional(),
  templateEmailUtilise: z.number().int().positive().optional(),
  customData: z.record(z.string(), z.unknown()).optional(),
});

export const updateInteractionSchema = z
  .object({
    dateInteraction: isoDateTime.optional(),
    typeInteraction: typeInteractionSchema.optional(),
    canal: canalInteractionSchema.nullable().optional(),
    contactPrincipal: z.number().int().positive().nullable().optional(),
    organisationPrincipale: z.number().int().positive().nullable().optional(),
    projetPrincipal: z.number().int().positive().nullable().optional(),
    evenementAssocie: z.number().int().positive().nullable().optional(),
    titreInteraction: z.string().min(1).max(300).optional(),
    resume: z.string().max(20_000).nullable().optional(),
    documentsEnvoyes: z.string().max(2000).nullable().optional(),
    suiteADonner: z.string().max(2000).nullable().optional(),
    responsableInterne: z.number().int().positive().nullable().optional(),
    niveauPriorite: prioriteSchema.nullable().optional(),
    dateEcheanceSuivi: isoDate.nullable().optional(),
    actionGeneree: z.boolean().optional(),
    origineEmail: origineEmailSchema.nullable().optional(),
    emailMessageId: z.string().max(500).nullable().optional(),
    templateEmailUtilise: z.number().int().positive().nullable().optional(),
    customData: z.record(z.string(), z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'Au moins un champ doit être fourni',
  });

export const listInteractionsQuerySchema = paginationSchema.extend({
  q: z.string().max(200).optional(),
  typeInteraction: typeInteractionSchema.optional(),
  canal: canalInteractionSchema.optional(),
  contactPrincipal: z.coerce.number().int().positive().optional(),
  organisationPrincipale: z.coerce.number().int().positive().optional(),
  projetPrincipal: z.coerce.number().int().positive().optional(),
  evenementAssocie: z.coerce.number().int().positive().optional(),
  responsableInterne: z.coerce.number().int().positive().optional(),
  origineEmail: origineEmailSchema.optional(),
  actionGeneree: z.coerce.boolean().optional(),
  dateInteractionDu: isoDate.optional(),
  dateInteractionAu: isoDate.optional(),
});
