/**
 * Small client-side fetch helpers. Their whole job is to make sure the user
 * never sees a raw parse error like:
 *   Unexpected token 'A', "An error o"... is not valid JSON
 * which happens when we call res.json() on a response that isn't JSON (an HTML
 * 500 page, an empty body, a gateway error). Always route error handling for
 * client fetches through these instead of a bare `await res.json()`.
 */

/**
 * Parse a response body as JSON without ever throwing. Returns {} when the body
 * is empty or isn't valid JSON, so callers can safely read `data.error` etc.
 */
export async function readJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  try {
    const text = await res.text();
    if (!text) return {} as T;
    return JSON.parse(text) as T;
  } catch {
    return {} as T;
  }
}

/**
 * Pull a friendly error message off a failed response. Prefers a server-supplied
 * `error`/`message` field (already user-facing by convention), then falls back
 * to a status-appropriate default — never the raw parse error or an HTML dump.
 */
export async function errorMessage(res: Response, fallback = "Something went wrong. Please try again."): Promise<string> {
  const data = await readJson<{ error?: string; message?: string }>(res);
  if (data.error) return data.error;
  if (data.message) return data.message;
  if (res.status === 401 || res.status === 403) return "You're not signed in or don't have access. Please sign in and try again.";
  if (res.status === 404) return "We couldn't find what you were looking for.";
  if (res.status === 429) return "You're going a bit fast — please wait a moment and try again.";
  if (res.status >= 500) return "The server ran into a problem. Please try again in a moment.";
  return fallback;
}
