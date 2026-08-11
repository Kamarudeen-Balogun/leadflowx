// Single source of truth for which PAGE routes render without a session.
//
// Shared by the server middleware (src/proxy.ts, default-deny gate) and the
// client DataProvider (which must NOT fetch app data / poll / redirect on these
// pages). Keeping one list here stops the two from drifting — a page that's
// public to the middleware but "app" to the provider would 401-poll and bounce
// anonymous visitors to login (the landing-page auto-redirect bug).
//
// Edge-safe: pure data + a pure function, no Node/DOM APIs.

export const PUBLIC_PAGE_PREFIXES = [
  '/about',
  '/features',
  '/how-it-works',
  '/privacy',
  '/terms',
  '/cookies',
  '/docs',
  '/auth', // login / signup / verify-code / welcome / reset
  '/invite', // invite landing — must be viewable before an account exists
  '/c', // public lead-capture pages
  '/f', // public forms
  '/book', // public booking pages
  '/capture', // public capture
];

/** True for page routes that render without a session (landing + the list above). */
export function isPublicPage(pathname: string): boolean {
  if (pathname === '/') return true; // landing page
  return PUBLIC_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'));
}
