export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type QueryParams = { [key: string]: string | number | boolean | undefined | null };

interface ApiOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  params?: QueryParams;
}

function buildUrl(path: string, params?: ApiOptions['params']): string {
  if (!params) return path;
  const url = new URL(path, window.location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url.pathname + url.search;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { body, params, headers, ...rest } = options;
  const url = buildUrl(path, params);

  // FormData : laisser le navigateur poser le Content-Type (multipart + boundary).
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  const response = await fetch(url, {
    credentials: 'include',
    ...rest,
    headers: {
      ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(headers ?? {}),
    },
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as T;

  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await response.json() : await response.text();

  if (!response.ok) {
    const errPayload =
      typeof data === 'object' && data !== null && 'error' in data
        ? (data as { error: { code?: string; message?: string; details?: unknown } }).error
        : null;
    throw new ApiError(
      response.status,
      errPayload?.code ?? 'UNKNOWN',
      errPayload?.message ?? `Erreur HTTP ${response.status}`,
      errPayload?.details,
    );
  }

  return data as T;
}

export const apiGet = <T>(path: string, params?: object) =>
  api<T>(path, { params: params as QueryParams | undefined });

export const apiPost = <T>(path: string, body?: unknown, params?: object) =>
  api<T>(path, { method: 'POST', body, params: params as QueryParams | undefined });

export const apiPatch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'PATCH', body });

export const apiDelete = <T = void>(path: string) => api<T>(path, { method: 'DELETE' });
