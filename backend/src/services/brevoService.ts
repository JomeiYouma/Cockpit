import { env } from '../config/env';
import { logger } from '../config/logger';
import { contactRepository } from '../repositories/contactRepository';
import { ValidationError } from '../lib/errors';

const BREVO_BASE = 'https://api.brevo.com/v3';
const LIST_NAME = 'Cockpit Newsletter';

interface BrevoStatus {
  configured: boolean;
  connected: boolean;
  email: string | null;
  message: string | null;
}

interface BrevoCampaign {
  id: number;
  name: string;
  subject: string | null;
  status: string;
}

function isConfigured(): boolean {
  return !!env.BREVO_API_KEY;
}

async function brevoFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  if (!env.BREVO_API_KEY) {
    throw new ValidationError('BREVO_API_KEY non configurée.');
  }
  const resp = await fetch(`${BREVO_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      'api-key': env.BREVO_API_KEY,
      accept: 'application/json',
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new ValidationError(`Brevo ${resp.status} : ${text.slice(0, 300)}`);
  }
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}

/**
 * Trouve la liste de diffusion Cockpit (ou la crée). Renvoie son id.
 * Si BREVO_LIST_ID est fixé dans l'env, il prime.
 */
async function resolveListId(): Promise<number> {
  if (env.BREVO_LIST_ID) return env.BREVO_LIST_ID;

  const lists = await brevoFetch<{ lists: { id: number; name: string }[] }>(
    '/contacts/lists?limit=50',
  );
  const existing = lists.lists?.find((l) => l.name === LIST_NAME);
  if (existing) return existing.id;

  // Création : nécessite un folderId.
  const folders = await brevoFetch<{ folders: { id: number }[] }>(
    '/contacts/folders?limit=10',
  );
  let folderId = folders.folders?.[0]?.id;
  if (!folderId) {
    const created = await brevoFetch<{ id: number }>('/contacts/folders', {
      method: 'POST',
      body: { name: 'Cockpit' },
    });
    folderId = created.id;
  }

  const list = await brevoFetch<{ id: number }>('/contacts/lists', {
    method: 'POST',
    body: { name: LIST_NAME, folderId },
  });
  return list.id;
}

export const brevoService = {
  async getStatus(): Promise<BrevoStatus> {
    if (!isConfigured()) {
      return {
        configured: false,
        connected: false,
        email: null,
        message: 'BREVO_API_KEY absente du .env backend.',
      };
    }
    try {
      const account = await brevoFetch<{ email?: string }>('/account');
      return {
        configured: true,
        connected: true,
        email: account.email ?? null,
        message: null,
      };
    } catch (err) {
      return {
        configured: true,
        connected: false,
        email: null,
        message: err instanceof Error ? err.message : 'Erreur Brevo',
      };
    }
  },

  /**
   * Pousse vers Brevo les contacts Cockpit ayant donné leur consentement
   * mailing, et les ajoute à la liste de diffusion Cockpit.
   */
  async syncContacts(): Promise<{ listId: number; envoyes: number }> {
    const listId = await resolveListId();

    const { items } = await contactRepository.list({
      consentementMailing: true,
      actif: true,
      page: 1,
      pageSize: 5000,
    });
    const jsonBody = items
      .filter((c) => c.emailPrincipal)
      .map((c) => ({
        email: c.emailPrincipal as string,
        attributes: {
          ...(c.prenom ? { PRENOM: c.prenom } : {}),
          ...(c.nom ? { NOM: c.nom } : {}),
        },
      }));

    if (jsonBody.length === 0) {
      return { listId, envoyes: 0 };
    }

    await brevoFetch('/contacts/import', {
      method: 'POST',
      body: {
        listIds: [listId],
        updateExistingContacts: true,
        emailBlacklist: false,
        smsBlacklist: false,
        jsonBody,
      },
    });

    logger.info({ listId, count: jsonBody.length }, 'Sync contacts Brevo terminé');
    return { listId, envoyes: jsonBody.length };
  },

  async listCampaigns(): Promise<BrevoCampaign[]> {
    const data = await brevoFetch<{
      campaigns: { id: number; name: string; subject?: string; status: string }[];
    }>('/emailCampaigns?type=classic&limit=20&sort=desc');
    return (data.campaigns ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      subject: c.subject ?? null,
      status: c.status,
    }));
  },
};
