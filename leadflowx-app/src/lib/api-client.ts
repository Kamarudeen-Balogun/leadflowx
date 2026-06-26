/**
 * API client helper — automatically includes API key in all requests.
 * Use this instead of raw fetch() for all internal API calls.
 */

const API_SECRET = process.env.NEXT_PUBLIC_API_SECRET || '';

interface ApiOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export async function apiFetch(path: string, options: ApiOptions = {}): Promise<Response> {
  const { params, ...fetchOptions } = options;

  // Build URL with query params
  const url = new URL(path, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  // Add API key header if configured
  const headers = new Headers(fetchOptions.headers || {});
  if (API_SECRET) {
    headers.set('x-api-key', API_SECRET);
  }

  return fetch(url.toString(), {
    ...fetchOptions,
    headers,
  });
}

export async function apiGet(path: string, params?: Record<string, string | number | boolean | undefined>) {
  return apiFetch(path, { method: 'GET', params });
}

export async function apiPost(path: string, body?: any, params?: Record<string, string | number | boolean | undefined>) {
  return apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    params,
  });
}

export async function apiPut(path: string, body?: any, params?: Record<string, string | number | boolean | undefined>) {
  return apiFetch(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    params,
  });
}

export async function apiDelete(path: string, params?: Record<string, string | number | boolean | undefined>) {
  return apiFetch(path, { method: 'DELETE', params });
}
