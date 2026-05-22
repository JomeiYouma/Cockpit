import type { Request } from 'express';
import { tacheRepository } from '../repositories/tacheRepository';
import { auditService } from './auditService';
import { logger } from '../config/logger';
import { NotFoundError } from '../lib/errors';
import type {
  Tache,
  CreateTacheInput,
  UpdateTacheInput,
  ListTachesFilters,
  RecurrenceTache,
} from '../domain/tache';
import type { PaginatedResult } from '../domain/common';
import type { User } from '../domain/user';

/** Calcule la prochaine échéance d'une tâche récurrente (format YYYY-MM-DD). */
function nextEcheance(base: string | null, recurrence: RecurrenceTache): string {
  const d = base ? new Date(base) : new Date();
  if (recurrence === 'quotidienne') d.setDate(d.getDate() + 1);
  else if (recurrence === 'hebdomadaire') d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export const tacheService = {
  list(filters: ListTachesFilters): Promise<PaginatedResult<Tache>> {
    return tacheRepository.list(filters);
  },

  getById(id: number): Promise<Tache | null> {
    return tacheRepository.findById(id);
  },

  async create(input: CreateTacheInput, actor: User, req: Request): Promise<Tache> {
    const created = await tacheRepository.insert(input);
    await auditService.log({
      type: 'tache.create',
      entiteType: 'tache',
      entiteId: created.idTache,
      actorUserId: actor.idUser,
      payload: { input },
      req,
    });
    return created;
  },

  async update(
    id: number,
    patch: UpdateTacheInput,
    actor: User,
    req: Request,
  ): Promise<Tache> {
    const before = await tacheRepository.findById(id);
    if (!before) throw new NotFoundError('Tâche introuvable');

    // Si on passe à statut 'fait' ou 'annule' sans dateRealisation explicite,
    // on la set à now() automatiquement.
    const finalPatch: UpdateTacheInput = { ...patch };
    if (
      (patch.statutTache === 'fait' || patch.statutTache === 'annule') &&
      !patch.dateRealisation &&
      !before.dateRealisation
    ) {
      finalPatch.dateRealisation = new Date().toISOString();
    }

    const updated = await tacheRepository.update(id, finalPatch);
    if (!updated) throw new NotFoundError('Tâche introuvable');

    await auditService.log({
      type: 'tache.update',
      entiteType: 'tache',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { patch: finalPatch, before, after: updated },
      req,
    });

    // Tâche récurrente clôturée → on crée automatiquement l'occurrence suivante.
    if (
      patch.statutTache === 'fait' &&
      before.statutTache !== 'fait' &&
      before.recurrence
    ) {
      try {
        const next = await tacheRepository.insert({
          titreTache: before.titreTache,
          description: before.description ?? undefined,
          checklist: before.checklist ?? undefined,
          typeTache: before.typeTache,
          statutTache: 'a_faire',
          priorite: before.priorite ?? undefined,
          contactAssocie: before.contactAssocie ?? undefined,
          organisationAssociee: before.organisationAssociee ?? undefined,
          projetAssocie: before.projetAssocie ?? undefined,
          responsable: before.responsable ?? undefined,
          dateEcheance: nextEcheance(before.dateEcheance, before.recurrence),
          recurrence: before.recurrence,
        });
        await auditService.log({
          type: 'tache.recurrence',
          entiteType: 'tache',
          entiteId: next.idTache,
          actorUserId: actor.idUser,
          payload: { from: id, recurrence: before.recurrence },
          req,
        });
      } catch (err) {
        logger.warn({ err, id }, 'Échec création occurrence récurrente');
      }
    }

    return updated;
  },

  async delete(id: number, actor: User, req: Request): Promise<void> {
    const before = await tacheRepository.findById(id);
    if (!before) throw new NotFoundError('Tâche introuvable');

    const ok = await tacheRepository.delete(id);
    if (!ok) throw new NotFoundError('Tâche introuvable');

    await auditService.log({
      type: 'tache.delete',
      entiteType: 'tache',
      entiteId: id,
      actorUserId: actor.idUser,
      payload: { before },
      req,
    });
  },
};
