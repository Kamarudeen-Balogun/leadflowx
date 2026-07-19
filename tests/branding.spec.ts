import { test, expect } from '@playwright/test';
import {
  isPaidPlan,
  resolveBranding,
  DEFAULT_BRAND_COLOR,
  PLATFORM_NAME,
  type OrgBrandingRecord,
} from '@/lib/branding';
import { sanitizeHexColor, sanitizePlainText } from '@/lib/sanitize';

// Pure-logic tests for the branding + plan-gate module. No server required.

function baseOrg(overrides: Partial<OrgBrandingRecord> = {}): OrgBrandingRecord {
  return {
    plan: 'free',
    trialEndsAt: null,
    subscriptionEndsAt: null,
    brandLogoUrl: null,
    brandColor: null,
    brandHeadline: null,
    brandSubtext: null,
    brandButtonLabel: null,
    name: 'Acme Inc.',
    description: null,
    ...overrides,
  };
}

test.describe('isPaidPlan', () => {
  test('free plan is not paid', () => {
    expect(isPaidPlan({ plan: 'free' })).toBe(false);
  });

  test('trialing (free) is not paid', () => {
    expect(isPaidPlan({ plan: 'free', subscriptionEndsAt: null })).toBe(false);
  });

  test('active monthly is paid', () => {
    expect(isPaidPlan({ plan: 'monthly' })).toBe(true);
  });

  test('active yearly is paid', () => {
    expect(isPaidPlan({ plan: 'yearly' })).toBe(true);
  });

  test('monthly with future end date is paid', () => {
    const future = new Date(Date.now() + 86_400_000);
    expect(isPaidPlan({ plan: 'monthly', subscriptionEndsAt: future })).toBe(true);
  });

  test('monthly with past end date is lapsed (not paid)', () => {
    const past = new Date(Date.now() - 86_400_000);
    expect(isPaidPlan({ plan: 'monthly', subscriptionEndsAt: past })).toBe(false);
  });
});

test.describe('resolveBranding platform mark gating', () => {
  test('free plan gets a prominent platform mark', () => {
    const b = resolveBranding(baseOrg({ plan: 'free' }));
    expect(b.paid).toBe(false);
    expect(b.platformMark).toBe('prominent');
  });

  test('paid plan gets a subtle platform mark (never removed)', () => {
    const b = resolveBranding(baseOrg({ plan: 'yearly' }));
    expect(b.paid).toBe(true);
    expect(b.platformMark).toBe('subtle');
  });
});

test.describe('resolveBranding value resolution + defaults', () => {
  test('falls back to org name and sensible defaults', () => {
    const b = resolveBranding(baseOrg());
    expect(b.name).toBe('Acme Inc.');
    expect(b.headline).toContain('Acme Inc.');
    expect(b.buttonLabel).toBe('Submit');
    expect(b.color).toBe(DEFAULT_BRAND_COLOR);
    expect(b.logoUrl).toBeNull();
  });

  test('uses custom branding when set', () => {
    const b = resolveBranding(
      baseOrg({
        brandHeadline: 'Talk to us',
        brandSubtext: 'We reply fast',
        brandButtonLabel: 'Send',
        brandColor: '#ff8800',
        brandLogoUrl: 'https://cdn.example.com/logo.png',
      }),
    );
    expect(b.headline).toBe('Talk to us');
    expect(b.subtext).toBe('We reply fast');
    expect(b.buttonLabel).toBe('Send');
    expect(b.color).toBe('#ff8800');
    expect(b.logoUrl).toBe('https://cdn.example.com/logo.png');
  });

  test('invalid color falls back to default', () => {
    const b = resolveBranding(baseOrg({ brandColor: 'red; background:url(x)' }));
    expect(b.color).toBe(DEFAULT_BRAND_COLOR);
  });

  test('dangerous logo URL is dropped', () => {
    const b = resolveBranding(baseOrg({ brandLogoUrl: 'javascript:alert(1)' }));
    expect(b.logoUrl).toBeNull();
  });

  test('missing org name falls back to platform name', () => {
    const b = resolveBranding(baseOrg({ name: '' }));
    expect(b.name).toBe(PLATFORM_NAME);
  });

  test('ampersand in name is not entity-escaped (renders as text)', () => {
    // Would show literal "&amp;" on the React capture page if double-escaped.
    const b = resolveBranding(baseOrg({ name: 'Acme & Co', brandHeadline: 'Deals & more' }));
    expect(b.name).toBe('Acme & Co');
    expect(b.headline).toBe('Deals & more');
  });

  test('angle brackets / handlers are stripped from headline', () => {
    const b = resolveBranding(baseOrg({ brandHeadline: '<img src=x onerror=alert(1)>Hi' }));
    expect(b.headline).not.toContain('<');
    expect(b.headline).not.toMatch(/onerror\s*=/i);
  });
});

test.describe('sanitizeHexColor', () => {
  test('accepts 6-digit hex and lowercases', () => {
    expect(sanitizeHexColor('#2563EB')).toBe('#2563eb');
  });
  test('accepts 3-digit hex', () => {
    expect(sanitizeHexColor('#fff')).toBe('#fff');
  });
  test('accepts 8-digit hex (with alpha)', () => {
    expect(sanitizeHexColor('#2563EBFF')).toBe('#2563ebff');
  });
  test('rejects names and injection attempts', () => {
    expect(sanitizeHexColor('red')).toBe('');
    expect(sanitizeHexColor('#12')).toBe('');
    expect(sanitizeHexColor('#2563EB; background:url(x)')).toBe('');
    expect(sanitizeHexColor('rgb(0,0,0)')).toBe('');
  });
});

test.describe('sanitizePlainText', () => {
  test('preserves ampersands and quotes without entity-escaping', () => {
    expect(sanitizePlainText('Tom & Jerry\'s "Diner"')).toBe('Tom & Jerry\'s "Diner"');
  });
  test('strips tags and inline handlers', () => {
    expect(sanitizePlainText('<script>alert(1)</script>hi')).toBe('scriptalert(1)/scripthi');
    expect(sanitizePlainText('x onclick=alert(1)')).not.toMatch(/onclick\s*=/i);
  });
  test('strips javascript/vbscript schemes', () => {
    expect(sanitizePlainText('javascript:alert(1)')).not.toMatch(/javascript:/i);
  });
  test('collapses whitespace and trims', () => {
    expect(sanitizePlainText('  a   b  ')).toBe('a b');
  });
});
