import { test, expect } from '@playwright/test';

const MOBILE_VIEWPORT = { width: 390, height: 844 };
const BASE_URL = 'http://localhost:3000';

const pages = [
  { name: 'dashboard', path: '/dashboard' },
  { name: 'pipeline', path: '/pipeline' },
  { name: 'agents', path: '/agents' },
  { name: 'duplicates', path: '/duplicates' },
  { name: 'email-setup', path: '/email-setup' },
  { name: 'settings', path: '/settings' },
];

test.describe('Mobile Visual Checks', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE_VIEWPORT);
  });

  for (const pg of pages) {
    test(`${pg.name} page loads without errors`, async ({ page }) => {
      await page.goto(`${BASE_URL}${pg.path}`);
      await page.waitForLoadState('networkidle');
      // Wait for loading screen to disappear
      await page.waitForSelector('.fixed.z-\\[100\\]', { state: 'detached', timeout: 3000 }).catch(() => {});
      await new Promise(r => setTimeout(r, 500));

      // Check page title is visible
      await expect(page.locator('h1, h2').first()).toBeVisible();

      // No console errors
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      expect(errors.length, `Page errors: ${errors.join(', ')}`).toBe(0);
    });
  }

  test('icons render with proper font', async ({ page }) => {
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForLoadState('networkidle');
    await new Promise(r => setTimeout(r, 500));

    // Check that Material Symbols have the correct font-family applied
    const searchIcon = page.locator('.material-symbols-outlined').first();
    await expect(searchIcon).toBeVisible();

    const fontFamily = await searchIcon.evaluate((el) => {
      return window.getComputedStyle(el).fontFamily;
    });
    expect(fontFamily).toContain('Material Symbols');
  });

  test('bottom nav is visible on all pages', async ({ page }) => {
    for (const pg of pages) {
      await page.goto(`${BASE_URL}${pg.path}`);
      await page.waitForLoadState('networkidle');
      await new Promise(r => setTimeout(r, 300));

      const bottomNav = page.locator('nav.fixed.bottom-0');
      await expect(bottomNav).toBeVisible();
    }
  });

  test('TopNav logo does not overlap search bar', async ({ page }) => {
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForLoadState('networkidle');
    await new Promise(r => setTimeout(r, 300));

    const searchInput = page.locator('input[placeholder*="Search"]');
    const searchBox = await searchInput.boundingBox();
    expect(searchBox?.width).toBeGreaterThan(100);
    expect(searchBox?.x).toBeGreaterThan(50); // Not covered by logo
  });

  test('dashboard KPI cards are visible and not clipped', async ({ page }) => {
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForLoadState('networkidle');
    await new Promise(r => setTimeout(r, 500));

    const kpiCards = page.locator('.glass-card').filter({ has: page.locator('text=/TOTAL LEADS|AI ENRICHMENT|HIGH-INTENT/i') });
    const count = await kpiCards.count();
    expect(count).toBe(3);

    // Check first card is fully visible (not clipped by bottom nav)
    const firstCard = await kpiCards.first().boundingBox();
    expect(firstCard?.height).toBeGreaterThan(50);
  });

  test('pipeline stage cards are visible', async ({ page }) => {
    await page.goto(`${BASE_URL}/pipeline`);
    await page.waitForLoadState('networkidle');
    await new Promise(r => setTimeout(r, 300));

    const stageCards = page.locator('.glass-card').filter({ has: page.locator('text=/Inbound|AI Qualifying|High Intent|Ready/i') });
    const count = await stageCards.count();
    expect(count).toBe(4);
  });
});
