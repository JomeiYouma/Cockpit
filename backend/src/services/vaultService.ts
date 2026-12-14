import { env } from '../config/env';
import { logger } from '../config/logger';
import { ValidationError } from '../lib/errors';

/**
 * Bridge to the local `bw serve` REST API (Bitwarden CLI). Lets Cockpit drive
 * the self-hosted Vaultwarden vault: unlocking, listing, reading
 * credentials.
 *
 * Security: the master password goes through the backend at unlock time and
 * is passed on to `bw serve`; it is never stored or logged. Locking goes
 * through /lock.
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
  /** Vault state. `unavailable` if `bw serve` cannot be reached. */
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
      logger.warn({ err }, 'bw serve unreachable');
      return {
        state: 'unavailable',
        message:
          '`bw serve` injoignable. Lance le Bitwarden CLI (bw serve) et vérifie BW_SERVE_URL.',
      };
    }
  },

  /** Unlocks the vault with the master password. */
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

  /** Lists the credentials (login type), without the passwords. */
  async listItems(search?: string): Promise<VaultItemSummary[]> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    const data = await bwFetch<{ data?: BwItem[] } | BwItem[]>(
      `/list/object/items${qs}`,
    );
    const items = Array.isArray(data) ? data : (data.data ?? []);
    return items.filter((i) => i.type === 1).map(toSummary);
  },

  /** Credential detail, password included (explicit read). */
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
