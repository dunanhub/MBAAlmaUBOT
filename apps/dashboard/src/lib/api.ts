const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';
const PUBLIC_API_URL = process.env.NEXT_PUBLIC_PUBLIC_API_URL ?? API_URL.replace(/\/api\/?$/, '');

export type ApiMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export async function apiRequest<T>(
  path: string,
  options: { method?: ApiMethod; token?: string | null; body?: unknown } = {},
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  let body: BodyInit | undefined;
  if (options.body) {
    body = isFormData ? (options.body as FormData) : JSON.stringify(options.body);
  }

  const response = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    body,
    cache: 'no-store',
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `API request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function resolveImageUrl(photoUrl?: string | null) {
  if (!photoUrl) return '';

  if (/^(https?:|data:|blob:)/i.test(photoUrl)) {
    return photoUrl;
  }

  if (photoUrl.startsWith('/uploads')) {
    return `${PUBLIC_API_URL.replace(/\/$/, '')}${photoUrl}`;
  }

  return photoUrl;
}
