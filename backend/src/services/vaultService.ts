import { env } from '../config/env';
import { logger } from '../config/logger';
import { ValidationError } from '../lib/errors';

/**
 * Pont vers l'API REST locale `bw serve` (Bitwarden CLI). Permet de piloter
 * le coffre Vaultwarden auto-hébergé depuis Cockpit : déverrouillage, liste,
 * lecture des identifiants.
 *
 * Sécurité : le mot de passe maître transite par le backend au moment du
 * déverrouillage puis est transmis à `bw serve` — il n'est jamais stocké ni
 * journalisé. Le verrou se fait via /lock.
 */

export type VaultState = 'unlocked' | 'locked' | 'unauthenticated' | 'unavailable';

export interface VaultStatus {
  state: VaultState;
  message: string | null;
}

export interface VaultItemSummary {
  id: string;
  name: string;
  username: string | null;
  uris: string[];
  hasPassword: boolean;
  hasTotp: boolean;
}

export interface VaultItemDetail extends VaultItemSummary {
  password: string | null;
  totp: string | null;
  notes: string | null;
}

interface BwLoginField {
  username?: string | null;
  password?: string | null;
  totp?: string | null;
  uris?: { uri?: string | null }[] | null;
}
interface BwItem {
  id: string;
  name: string;
  type: number;
  notes?: string | null;
  login?: BwLoginField | null;
}

async function bwFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const resp = await fetch(`${env.BW_SERVE_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: options.body !== undefined ? { 'content-type': 'application/json' } : {},
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const json = (await resp.json().catch(() => null)) as
    | { success?: boolean; data?: unknown; message?: string }
    | null;
  if (!resp.ok || (json && json.success === false)) {
    throw new ValidationError(json?.message ?? `bw serve a renvoyé ${resp.status}`);
  }
  return (json?.data ?? json) as T;
}

function toSummary(item: BwItem): VaultItemSummary {
  const login = item.login ?? {};
  return {
    id: item.id,
    name: item.name,
    username: login.username ?? null,
    uris: (login.uris ?? []).map((u) => u.uri ?? '').filter(Boolean),
    hasPassword: !!login.password,
    hasTotp: !!login.totp,
  };
}

export const vaultService = {
  /** État du coffre. `unavailable` si `bw serve` est injoignable. */
  async getStatus(): Promise<VaultStatus> {
    try {
      const data = await bwFetch<{ template?: { status?: string }; status?: string }>(
        '/status',
      );
      const raw = data.template?.status ?? data.status ?? 'locked';
      const state: VaultState =
        raw === 'unlocked' || raw === 'locked' || raw === 'unauthenticated'
          ? raw
          : 'locked';
      return { state, message: null };
    } catch (err) {
      logger.warn({ err }, 'bw serve injoignable');
      return {
        state: 'unavailable',
        message:
          '`bw serve` injoignable. Lance le Bitwarden CLI (bw serve) et vérifie BW_SERVE_URL.',
      };
    }
  },

  /** Déverrouille le coffre avec le mot de passe maître. */
  async unlock(password: string): Promise<VaultStatus> {
    if (!password) throw new ValidationError('Mot de passe maître requis.');
    await bwFetch('/unlock', { method: 'POST', body: { password } });
    return this.getStatus();
  },

  async lock(): Promise<VaultStatus> {
    await bwFetch('/lock', { method: 'POST' });
    return { state: 'locked', message: null };
  },

  async sync(): Promise<void> {
    await bwFetch('/sync', { method: 'POST' });
  },

  /** Liste les identifiants (type login), sans les mots de passe. */
  async listItems(search?: string): Promise<VaultItemSummary[]> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    const data = await bwFetch<{ data?: BwItem[] } | BwItem[]>(
      `/list/object/items${qs}`,
    );
    const items = Array.isArray(data) ? data : (data.data ?? []);
    return items.filter((i) => i.type === 1).map(toSummary);
  },

  /** Détail d'un identifiant, mot de passe inclus (lecture explicite). */
  async getItem(id: string): Promise<VaultItemDetail> {
    const item = await bwFetch<BwItem>(`/object/item/${encodeURIComponent(id)}`);
    const login = item.login ?? {};
    return {
      ...toSummary(item),
      password: login.password ?? null,
      totp: login.totp ?? null,
      notes: item.notes ?? null,
    };
  },
};
