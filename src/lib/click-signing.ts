import { createHmac, timingSafeEqual } from "crypto";

/**
 * HMAC signing for click-tracking redirect links (SEC-A17).
 *
 * The tracked-click endpoint (/api/track/click/[trackingId]) 302-redirects to a
 * `url` query param. Without a signature it will redirect ANYWHERE, so a link
 * like `https://<app>/api/track/click/x?url=https://phish.example` is a phishing
 * pivot that borrows the app's trusted domain. We therefore sign every tracked
 * URL at generation time and refuse to redirect unless the signature verifies —
 * i.e. only redirect to destinations WE emitted.
 *
 * The signature binds the destination to its trackingId. Secret reuses
 * API_SECRET (already the app's HMAC secret for session cookies; required in
 * production). ENCRYPTION_KEY is a last-resort fallback so signing still works
 * in dev setups that only set that one.
 */
const SECRET = process.env.API_SECRET || process.env.ENCRYPTION_KEY || "";

/** Deterministic HMAC over `${trackingId}:${decodedUrl}`, hex-encoded. */
export function signTrackedUrl(trackingId: string, url: string): string {
  return createHmac("sha256", SECRET).update(`${trackingId}:${url}`).digest("hex");
}

/** Constant-time verification of a tracked-URL signature. */
export function verifyTrackedUrl(trackingId: string, url: string, sig: string | null): boolean {
  if (!sig) return false;
  const expected = signTrackedUrl(trackingId, url);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  // Length guard first: timingSafeEqual throws on length mismatch.
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
