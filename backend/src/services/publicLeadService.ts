import type { Request } from 'express';
import { tx } from '../db/client';
import { auditService } from './auditService';
import { logger } from '../config/logger';

export interface PublicLeadInput {
  // Identité
  prenom?: string;
  nom?: string;
  emailPrincipal: string;
  telephone?: string;
  fonction?: string;
  // Organisation rattachée (créée si nouvelle, sinon réutilise par nom)
  organisation?: {
    nomOrganisation: string;
    typeOrganisation?: string;
    siteWeb?: string;
    ville?: string;
    pays?: string;
  };
  // Projet (rattachement contacts_projets si codeProjet valide)
  codeProjet?: string;
  // Newsletter (subscribe au segment si consentement + sendy_list_id valide)
  consentementMailing?: boolean;
  segmentSendyId?: string;
  // Interaction décrite par la soumission
  titreInteraction?: string;
  resume?: string;
  sourceInitiale?: string;
}

export interface PublicLeadResult {
  contactId: number;
  wasNew: boolean;
  organisationId: number | null;
  projetId: number | null;
  subscribed: boolean;
}

/**
 * Pipeline d'ingestion d'un lead public (formulaire site web).
 * Tout est fait dans une seule transaction pour rester cohérent.
 *
 * Idempotent par email :
 *  - Si le contact existe (citext, donc case-insensitive), on ne le recrée pas
 *    et on tague juste la nouvelle interaction.
 *  - Si l'organisation existe (lower match sur nom), on la réutilise.
 *  - contacts_projets et contacts_mailing : ON CONFLICT DO NOTHING.
 */
export const publicLeadService = {
  async process(input: PublicLeadInput, req?: Request): Promise<PublicLeadResult> {
    const result = await tx(async (client) => {
      // 1) Organisation : find-or-create
      let organisationId: number | null = null;
      if (input.organisation?.nomOrganisation) {
        const existing = await client.query<{ id_organisation: number }>(
          `SELECT id_organisation
             FROM organisations
            WHERE lower(nom_organisation) = lower($1)
            LIMIT 1`,
          [input.organisation.nomOrganisation],
        );
        if (existing.rows[0]) {
          organisationId = existing.rows[0].id_organisation;
        } else {
          const created = await client.query<{ id_organisation: number }>(
            `INSERT INTO organisations
               (nom_organisation, type_organisation, site_web, ville, pays)
             VALUES ($1, $2::type_organisation, $3, $4, $5)
             RETURNING id_organisation`,
            [
              input.organisation.nomOrganisation,
              input.organisation.typeOrganisation ?? null,
              input.organisation.siteWeb ?? null,
              input.organisation.ville ?? null,
              input.organisation.pays ?? null,
            ],
          );
          organisationId = created.rows[0]!.id_organisation;
        }
      }

      // 2) Contact : find-or-create par email (citext = case-insensitive natif)
      let contactId: number;
      let wasNew: boolean;
      const existingContact = await client.query<{ id_contact: number }>(
        `SELECT id_contact FROM contacts WHERE email_principal = $1 LIMIT 1`,
        [input.emailPrincipal],
      );
      if (existingContact.rows[0]) {
        contactId = existingContact.rows[0].id_contact;
        wasNew = false;
        // Touch + complète l'organisation si manquante
        await client.query(
          `UPDATE contacts
              SET dernier_contact_date = CURRENT_DATE,
                  organisation_principale = COALESCE(organisation_principale, $2)
            WHERE id_contact = $1`,
          [contactId, organisationId],
        );
      } else {
        const consentement = input.consentementMailing === true;
        const created = await client.query<{ id_contact: number }>(
          `INSERT INTO contacts
             (prenom, nom, email_principal, telephone, fonction, organisation_principale,
              statut_contact, source_initiale, consentement_mailing,
              date_consentement, origine_consentement, dernier_contact_date)
           VALUES ($1, $2, $3, $4, $5, $6,
                   'a_qualifier'::statut_contact, $7, $8,
                   CASE WHEN $8 THEN now() ELSE NULL END, $9, CURRENT_DATE)
           RETURNING id_contact`,
          [
            input.prenom ?? null,
            input.nom ?? null,
            input.emailPrincipal,
            input.telephone ?? null,
            input.fonction ?? null,
            organisationId,
            input.sourceInitiale ?? 'formulaire_public',
            consentement,
            consentement ? (input.sourceInitiale ?? 'formulaire_public') : null,
          ],
        );
        contactId = created.rows[0]!.id_contact;
        wasNew = true;
      }

      // 3) Projet : lookup par code
      let projetId: number | null = null;
      if (input.codeProjet) {
        const proj = await client.query<{ id_projet: number }>(
          `SELECT id_projet FROM projets WHERE code_projet = $1 AND actif = TRUE LIMIT 1`,
          [input.codeProjet],
        );
        projetId = proj.rows[0]?.id_projet ?? null;
      }

      // 4) Interaction
      await client.query(
        `INSERT INTO interactions
           (date_interaction, type_interaction, canal,
            contact_principal, organisation_principale, projet_principal,
            titre_interaction, resume)
         VALUES (now(), 'autre'::type_interaction, 'formulaire'::canal_interaction,
                 $1, $2, $3, $4, $5)`,
        [
          contactId,
          organisationId,
          projetId,
          input.titreInteraction ?? 'Soumission formulaire site',
          input.resume ?? null,
        ],
      );

      // 5) Rattachement contacts_projets (idempotent)
      if (projetId) {
        await client.query(
          `INSERT INTO contacts_projets (contact, projet, statut_lien)
           VALUES ($1, $2, 'prospect'::statut_lien_contact_projet)
           ON CONFLICT (contact, projet, role_dans_projet) DO NOTHING`,
          [contactId, projetId],
        );
      }

      // 6) Subscription newsletter
      let subscribed = false;
      if (input.consentementMailing && input.segmentSendyId) {
        const seg = await client.query<{ id_segment: number }>(
          `SELECT id_segment
             FROM mailing_segments
            WHERE sendy_list_id = $1 AND actif = TRUE
            LIMIT 1`,
          [input.segmentSendyId],
        );
        if (seg.rows[0]) {
          await client.query(
            `INSERT INTO contacts_mailing
               (contact, segment, email_utilise, source_sync, notes)
             VALUES ($1, $2, $3, 'formulaire_public', $4)
             ON CONFLICT (contact, segment) DO NOTHING`,
            [
              contactId,
              seg.rows[0].id_segment,
              input.emailPrincipal,
              input.sourceInitiale ?? null,
            ],
          );
          subscribed = true;
        } else {
          logger.warn(
            { segmentSendyId: input.segmentSendyId },
            'Segment sendy_list_id inconnu, subscription ignorée',
          );
        }
      }

      return { contactId, wasNew, organisationId, projetId, subscribed };
    });

    // Audit log hors transaction (n'a pas besoin d'être atomique avec la création)
    await auditService.log({
      type: 'public.lead',
      entiteType: 'contact',
      entiteId: result.contactId,
      payload: {
        wasNew: result.wasNew,
        organisationId: result.organisationId,
        projetId: result.projetId,
        subscribed: result.subscribed,
        email: input.emailPrincipal,
        codeProjet: input.codeProjet ?? null,
      },
      req,
    });

    return result;
  },
};
