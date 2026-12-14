import type { Request } from 'express';
import { templateEmailRepository } from '../repositories/templateEmailRepository';
import { contactRepository } from '../repositories/contactRepository';
import { organisationRepository } from '../repositories/organisationRepository';
import { projetRepository } from '../repositories/projetRepository';
import { evenementRepository } from '../repositories/evenementRepository';
import { auditService } from './auditService';
import { renderTemplate, extractTemplateVariables } from '../lib/templateEngine';
import { NotFoundError } from '../lib/errors';
import type {
  TemplateEmail,
  CreateTemplateEmailInput,
  UpdateTemplateEmailInput,
  ListTemplatesFilters,
  RenderTemplateInput,
  RenderedTemplate,
} from '../domain/templateEmail';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

export const templateEmailService = {
  list(filters: ListTemplatesFilters): Promise<PaginatedResult<TemplateEmail>> {
    return templateEmailRepository.list(filters);
  },

  getById(id: number): Promise<TemplateEmail | null> {
    return templateEmailRepository.findById(id);
  },

  /** Returns the list of variables referenced in the template (for the UI). */
  async extractVariables(id: number): Promise<string[]> {
    const template = await templateEmailRepository.findById(id);
    if (!template) throw new NotFoundError('Template introuvable');
    const fromObjet = extractTemplateVariables(template.objetEmail);
    const fromCorps = extractTemplateVariables(template.corpsTemplate);
    return Array.from(new Set([...fromObjet, ...fromCorps]));
  },

  async create(
    input: CreateTemplateEmailInput,
    actor: User,
    req: Request,
  ): Promise<TemplateEmail> {
    const created = await templateEmailRepository.insert(input);
    await auditService.log({
      type: 'template_email.create',
      entiteType: 'template_email',
      entiteId: created.idTemplate,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateTemplateEmailInput,
    actor: User,
    req: Request,
  ): Promise<TemplateEmail> {
    const before = await templateEmailRepository.findById(id);
    if (!before) throw new NotFoundError('Template introuvable');

    const updated = await templateEmailRepository.update(id, patch);
    if (!updated) throw new NotFoundError('Template introuvable');

    await auditService.log({
      type: 'template_email.update',
      entiteType: 'template_email',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch, before, after: updated },
      req,
    });
    return updated;
  },

  async deactivate(id: number, actor: User, req: Request): Promise<TemplateEmail> {
    const updated = await templateEmailRepository.update(id, { actif: false });
    if (!updated) throw new NotFoundError('Template introuvable');
    await auditService.log({
      type: 'template_email.deactivate',
      entiteType: 'template_email',
      entiteId: id,
      actorUserId: actor.idUser,
      req,
    });
    return updated;
  },

  /**
   * Renders a template with the real data of a contact/project/event.
   * Precedence for each variable:
   *   1. ad-hoc `overrides` given in the request
   *   2. explicit request field (lienDossier, signature)
   *   3. value derived from the linked entities
   *   4. template default value (e.g. lienDossier)
   *   5. empty string
   */
  async render(id: number, input: RenderTemplateInput): Promise<RenderedTemplate> {
    const template = await templateEmailRepository.findById(id);
    if (!template) throw new NotFoundError('Template introuvable');

    const contact = input.contactId
      ? await contactRepository.findById(input.contactId)
      : null;

    const orga =
      contact?.organisationPrincipale !== undefined && contact.organisationPrincipale !== null
        ? await organisationRepository.findById(contact.organisationPrincipale)
        : null;

    const projetId = input.projetId ?? template.projetAssocie ?? null;
    const projet = projetId ? await projetRepository.findById(projetId) : null;

    const evenement = input.evenementId
      ? await evenementRepository.findById(input.evenementId)
      : null;

    const vars: Record<string, string> = {
      prenom: contact?.prenom ?? '',
      nom: contact?.nom ?? '',
      nom_complet: contact?.nomComplet ?? '',
      organisation: orga?.nomOrganisation ?? '',
      projet: projet?.nomProjet ?? '',
      evenement: evenement?.nomEvenement ?? '',
      lien_dossier: input.lienDossier ?? template.lienDossier ?? '',
      signature: input.signature ?? '',
      ...input.overrides,
    };

    return {
      objetEmail: renderTemplate(template.objetEmail, vars),
      corpsEmail: renderTemplate(template.corpsTemplate, vars),
      variables: vars,
    };
  },
};
