import { env } from '../config/env';

interface SendyResponse {
  ok: boolean;
  message: string;
  raw: string;
}

/**
 * Sendy renvoie du texte brut, pas du JSON. Pour /subscribe et /unsubscribe,
 * la convention est `boolean=true` qui produit "1" en succès, ou un message
 * d'erreur lisible. "Already subscribed." est considéré comme un succès.
 */
async function sendyRequest(
  path: string,
  body: Record<string, string>,
): Promise<SendyResponse> {
  if (!env.SENDY_API_URL) {
    throw new Error('SENDY_API_URL non configuré dans .env');
  }
  const formData = new URLSearchParams(body);
  const url = `${env.SENDY_API_URL.replace(/\/+$/, '')}${path}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData.toString(),
  });
  const raw = (await response.text()).trim();
  const okMarkers = ['1', 'already subscribed.'];
  const ok = response.ok && okMarkers.includes(raw.toLowerCase());
  return { ok, message: raw, raw };
}

export const sendyClient = {
  async subscribe(input: {
    email: string;
    name?: string;
    listId: string;
  }): Promise<SendyResponse> {
    if (!env.SENDY_API_KEY) {
      throw new Error('SENDY_API_KEY non configuré dans .env');
    }
    return sendyRequest('/subscribe', {
      email: input.email,
      name: input.name ?? '',
      list: input.listId,
      api_key: env.SENDY_API_KEY,
      boolean: 'true',
    });
  },

  async unsubscribe(input: { email: string; listId: string }): Promise<SendyResponse> {
    return sendyRequest('/unsubscribe', {
      email: input.email,
      list: input.listId,
      boolean: 'true',
    });
  },

  isConfigured(): boolean {
    return Boolean(env.SENDY_API_URL && env.SENDY_API_KEY);
  },
};
