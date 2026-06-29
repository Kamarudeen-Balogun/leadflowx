/**
 * API client helper — for internal browser API calls.
 * Browser requests are allowed through the proxy without an API key.
 */

interface ApiOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export async function apiFetch(path: string, options: ApiOptions = {}): Promise<Response> {
  const { params, ...fetchOptions } = options;

  const url = new URL(path, typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return fetch(url.toString(), {
    ...fetchOptions,
    headers: new Headers(fetchOptions.headers || {}),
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
