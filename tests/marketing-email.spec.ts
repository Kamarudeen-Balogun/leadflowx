import { test, expect } from '@playwright/test';
import { getSegmentEmail } from '@/lib/email-service';
import { unsubscribeUrl, MARKETING_COOLDOWN_DAYS, SEGMENT_REPEAT_DAYS } from '@/lib/marketing-email';

// Pure-logic tests for the marketing-email safety changes. No server/DB required.

const metrics = { leadsCreated: 5, daysSinceSignup: 20, trialEndsAt: null };

test.describe('getSegmentEmail — no default marketing send', () => {
  test('active_free_user gets no proactive email', () => {
    expect(getSegmentEmail('active_free_user', 'Sam', metrics)).toBeNull();
  });

  test('unmapped/unknown segment gets no email', () => {
    // @ts-expect-error deliberately passing an out-of-union value
    expect(getSegmentEmail('totally_unknown', 'Sam', metrics)).toBeNull();
  });

  test('lifecycle segments still return a template', () => {
    for (const seg of ['new_onboarding', 'trial_expired', 'dormant', 'at_risk_churn'] as const) {
      const email = getSegmentEmail(seg, 'Sam', metrics);
      expect(email, seg).not.toBeNull();
      expect(email!.subject.length).toBeGreaterThan(0);
      expect(email!.html.length).toBeGreaterThan(0);
    }
  });
});

test.describe('unsubscribeUrl', () => {
  test('builds an absolute one-click URL carrying the token', () => {
    const url = unsubscribeUrl('abc123');
    expect(url).toContain('/api/unsubscribe/marketing?token=abc123');
    expect(url.startsWith('http')).toBe(true);
  });

  test('url-encodes the token', () => {
    expect(unsubscribeUrl('a b/c')).toContain('token=a%20b%2Fc');
  });
});

test.describe('cooldown constants are sane', () => {
  test('per-segment repeat guard is at least as long as the global cooldown', () => {
    expect(SEGMENT_REPEAT_DAYS).toBeGreaterThanOrEqual(MARKETING_COOLDOWN_DAYS);
  });
});
