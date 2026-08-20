/**
 * Constant-time string comparison (SEC-A23).
 *
 * `a !== b` short-circuits at the first differing character, so the time it
 * takes to reject a wrong value leaks how many leading characters were correct.
 * Against a secret compared on every request (session HMAC, cron secret, API
 * key) that timing signal can, in principle, be used to recover the secret one
 * character at a time. This helper instead XOR-accumulates across the whole
 * string so the comparison time is independent of *where* the mismatch is.
 *
 * Pure JS + charCode math, no imports — so it runs unchanged in the Edge runtime
 * (middleware / session verification) where Node's `crypto.timingSafeEqual` is
 * unavailable. A length mismatch returns early: the length of an HMAC/secret is
 * fixed or non-sensitive, and Node's own `timingSafeEqual` likewise requires
 * equal-length inputs.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}
