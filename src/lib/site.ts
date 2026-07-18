/**
 * Central site configuration.
 *
 * SITE_URL is the canonical, publicly reachable origin used for SEO metadata,
 * sitemap/robots, structured data, and absolute links in emails.
 *
 * Resolution order:
 *   1. NEXT_PUBLIC_SITE_URL  - explicit override (set this in production)
 *   2. NEXT_PUBLIC_APP_URL   - existing app URL variable
 *   3. VERCEL_URL            - auto-provided by Vercel (no protocol)
 *   4. Hardcoded production fallback (the live Vercel deployment)
 *
 * IMPORTANT: Do not hardcode a custom domain we do not own. The project is
 * hosted at the Vercel URL below until a real domain is registered.
 */
const FALLBACK_SITE_URL = "https://leadflowx-neon.vercel.app";

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (explicit && /^https?:\/\//.test(explicit) && !explicit.includes("localhost")) {
    return explicit.replace(/\/$/, "");
  }

  const vercelUrl = process.env.VERCEL_URL;
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/$/, "")}`;
  }

  return FALLBACK_SITE_URL;
}

export const SITE_URL = resolveSiteUrl();

/** Build an absolute URL for a given path. */
export function absoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized}`;
}
