/**
 * Ad-reward credit economics + server-side grant policy.
 *
 * SECURITY MODEL: credits are never granted from a bare client POST. Instead:
 *   1. Client calls /api/ads/begin  → server mints an AdSession row (issuedAt).
 *   2. Client shows the ad, and only after the minimum watch time returns the
 *      sessionId to /api/ads/watch → server verifies the session is unclaimed
 *      and old enough, then grants credits and stamps claimedAt (single use).
 * This makes "curl the endpoint in a loop" worthless: no session, no credit,
 * and each session pays exactly once.
 *
 * ECONOMICS: a rewarded impression from a small-publisher web network realistically
 * nets us ~$0.008–0.02 (eCPM ~$8–20 / 1000). We keep a margin and price credits so
 * the platform stays ahead: one ad → CREDITS_PER_AD credits, and the action costs
 * (see /api/credits CREDIT_COSTS, mostly 1–15) are tuned so a handful of ads funds
 * meaningful usage without letting ad revenue undercut the $29/mo plan.
 */

// Credits granted per fully-watched rewarded ad. Deliberately modest: enough to
// keep a free user moving, not so generous that ad-farming replaces subscribing.
export const CREDITS_PER_AD = 2;

// Minimum seconds a rewarded ad must be on screen before a claim is honored.
// Matches typical rewarded-video length; blocks instant replay claims.
export const MIN_WATCH_SECONDS = 15;

// A claim must arrive within this window of issue, or the session is stale
// (prevents stockpiling pre-issued sessions to burst-claim later).
export const SESSION_MAX_AGE_SECONDS = 15 * 60;

// Per-org daily cap on ad-earned credits, so the free tier can't be farmed
// indefinitely in place of subscribing.
export const MAX_AD_CREDITS_PER_DAY = 40;
