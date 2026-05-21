import type { Request } from 'express';
import { google } from 'googleapis';
import { getOAuth2ClientForUser } from '../lib/gmailClient';
import { interactionRepository } from '../repositories/interactionRepository';
import { contactRepository } from '../repositories/contactRepository';
import { templateEmailService } from './templateEmailService';
import { auditService } from './auditService';
import { ValidationError, NotFoundError } from '../lib/errors';
import type { User } from '../domain/user';
import type { Interaction } from '../domain/interaction';

interface SendInput {
  to: string;
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  bodyType?: 'text' | 'html';
  contactPrincipal?: number;
  organisationPrincipale?: number;
  projetPrincipal?: number;
  templateEmailUtilise?: number;
}

interface SendFromTemplateInput {
  contactId: number;
  projetId?: number;
  evenementId?: number;
  to?: string;
  cc?: string[];
  bcc?: string[];
  lienDossier?: string;
  signature?: string;
  overrides?: Record<string, string>;
  bodyType?: 'text' | 'html';
}

interface GmailResult {
  messageId: string | null;
  threadId: string | null;
  interaction: Interaction;
}

/**
 * Retire CR/LF (et tab) d'une valeur de header pour empêcher l'injection
 * d'en-têtes additionnels (`Subject: foo\r\nBcc: attacker@evil`).
 */
function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').trim();
}

/** Encode un sujet pour qu'il survive les caractères non-ASCII (accents, etc.). */
function encodeRFC2047(subject: string): string {
  if (/^[\x20-\x7E]*$/.test(subject)) return subject;
  return `=?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`;
}

function buildRawMessage(opts: {
  from: string;
  to: string;
  cc?: string[];
  bcc?: string[];
  subject: string;
  body: string;
  bodyType: 'text' | 'html';
}): string {
  const from = sanitizeHeaderValue(opts.from);
  const to = sanitizeHeaderValue(opts.to);
  const cc = opts.cc?.map(sanitizeHeaderValue).filter(Boolean);
  const bcc = opts.bcc?.map(sanitizeHeaderValue).filter(Boolean);
  const subject = sanitizeHeaderValue(opts.subject);

  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    cc?.length ? `Cc: ${cc.join(', ')}` : '',
    bcc?.length ? `Bcc: ${bcc.join(', ')}` : '',
    `Subject: ${encodeRFC2047(subject)}`,
    'MIME-Version: 1.0',
    opts.bodyType === 'html'
      ? 'Content-Type: text/html; charset=UTF-8'
      : 'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
  ]
    .filter(Boolean)
    .join('\r\n');
  const raw = `${headers}\r\n\r\n${opts.body}`;
  return Buffer.from(raw, 'utf-8').toString('base64url');
}

async function logAudit(
  actor: User,
  req: Request | undefined,
  action: string,
  payload: Record<string, unknown>,
): Promise<void> {
  await auditService.log({
    type: action,
    actorUserId: actor.idUser,
    payload,
    req,
  });
}

export const gmailService = {
  /** Envoi direct (le contenu est déjà rendu côté caller). */
  async send(input: SendInput, actor: User, req?: Request): Promise<GmailResult> {
    const auth = await getOAuth2ClientForUser(actor.idUser);
    const gmail = google.gmail({ version: 'v1', auth });

    const raw = buildRawMessage({
      from: actor.email,
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject: input.subject,
      body: input.body,
      bodyType: input.bodyType ?? 'text',
    });

    const response = await gmail.users.messages.send({
      userId: 'me',
      requestBody: { raw },
    });

    const interaction = await interactionRepository.insert({
      dateInteraction: new Date().toISOString(),
      typeInteraction: 'mail_envoye',
      canal: 'email',
      contactPrincipal: input.contactPrincipal,
      organisationPrincipale: input.organisationPrincipale,
      projetPrincipal: input.projetPrincipal,
      titreInteraction: input.subject,
      resume: input.body.slice(0, 4000),
      responsableInterne: actor.idUser,
      origineEmail: input.templateEmailUtilise ? 'gmail_automatise' : 'gmail_manuel',
      emailMessageId: response.data.id ?? undefined,
      templateEmailUtilise: input.templateEmailUtilise,
    });

    await logAudit(actor, req, 'gmail.send', {
      messageId: response.data.id,
      threadId: response.data.threadId,
      to: input.to,
      subject: input.subject,
      interactionId: interaction.idInteraction,
    });

    return {
      messageId: response.data.id ?? null,
      threadId: response.data.threadId ?? null,
      interaction,
    };
  },

  /** Crée un brouillon Gmail (l'utilisateur l'enverra manuellement). */
  async draft(input: SendInput, actor: User, req?: Request): Promise<GmailResult> {
    const auth = await getOAuth2ClientForUser(actor.idUser);
    const gmail = google.gmail({ version: 'v1', auth });

    const raw = buildRawMessage({
      from: actor.email,
      to: input.to,
      cc: input.cc,
      bcc: input.bcc,
      subject: input.subject,
      body: input.body,
      bodyType: input.bodyType ?? 'text',
    });

    const response = await gmail.users.drafts.create({
      userId: 'me',
      requestBody: { message: { raw } },
    });

    const interaction = await interactionRepository.insert({
      dateInteraction: new Date().toISOString(),
      typeInteraction: 'envoi_dossier',
      canal: 'email',
      contactPrincipal: input.contactPrincipal,
      organisationPrincipale: input.organisationPrincipale,
      projetPrincipal: input.projetPrincipal,
      titreInteraction: `[BROUILLON] ${input.subject}`,
      resume: input.body.slice(0, 4000),
      responsableInterne: actor.idUser,
      origineEmail: 'gmail_manuel',
      emailMessageId: response.data.message?.id ?? undefined,
      templateEmailUtilise: input.templateEmailUtilise,
    });

    await logAudit(actor, req, 'gmail.draft', {
      draftId: response.data.id,
      messageId: response.data.message?.id,
      to: input.to,
      subject: input.subject,
      interactionId: interaction.idInteraction,
    });

    return {
      messageId: response.data.message?.id ?? null,
      threadId: response.data.message?.threadId ?? null,
      interaction,
    };
  },

  /**
   * Combo : rend un template avec les données réelles d'un contact + envoie via Gmail
   * + crée l'interaction associée.
   */
  async sendFromTemplate(
    templateId: number,
    input: SendFromTemplateInput,
    actor: User,
    req: Request,
    mode: 'send' | 'draft' = 'send',
  ): Promise<GmailResult & { rendered: { objet: string; corps: string } }> {
    const contact = await contactRepository.findById(input.contactId);
    if (!contact) throw new NotFoundError('Contact introuvable');

    const to = input.to ?? contact.emailPrincipal;
    if (!to) {
      throw new ValidationError(
        "Aucune adresse destinataire : le contact n'a pas d'email_principal et `to` n'est pas fourni",
      );
    }

    const rendered = await templateEmailService.render(templateId, {
      contactId: input.contactId,
      projetId: input.projetId,
      evenementId: input.evenementId,
      lienDossier: input.lienDossier,
      signature: input.signature,
      overrides: input.overrides,
    });

    const sendInput: SendInput = {
      to,
      cc: input.cc,
      bcc: input.bcc,
      subject: rendered.objetEmail,
      body: rendered.corpsEmail,
      bodyType: input.bodyType ?? 'text',
      contactPrincipal: input.contactId,
      organisationPrincipale: contact.organisationPrincipale ?? undefined,
      projetPrincipal: input.projetId ?? undefined,
      templateEmailUtilise: templateId,
    };

    const result =
      mode === 'send'
        ? await this.send(sendInput, actor, req)
        : await this.draft(sendInput, actor, req);

    return {
      ...result,
      rendered: { objet: rendered.objetEmail, corps: rendered.corpsEmail },
    };
  },
};
