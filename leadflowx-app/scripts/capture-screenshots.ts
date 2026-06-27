import { chromium } from 'playwright';
import * as path from 'path';
import * as fs from 'fs';

const MOBILE_VIEWPORT = { width: 390, height: 844 };
const DESKTOP_VIEWPORT = { width: 1280, height: 720 };
const BASE_URL = 'http://localhost:3000';
const OUTPUT_DIR = path.join(__dirname, '..', 'docs', 'screenshots');

const pages = [
  { name: '01-dashboard', path: '/dashboard' },
  { name: '02-pipeline', path: '/pipeline' },
  { name: '03-agents', path: '/agents' },
  { name: '04-duplicates', path: '/duplicates' },
  { name: '05-email-setup', path: '/email-setup' },
  { name: '06-settings', path: '/settings' },
];

async function main() {
  console.log('Starting screenshot capture...');
  console.log(`Output: ${OUTPUT_DIR}`);

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const browser = await chromium.launch();

  // Mobile screenshots
  console.log('\n--- Mobile Screenshots ---');
  const mobileContext = await browser.newContext({ viewport: MOBILE_VIEWPORT });
  const mobilePage = await mobileContext.newPage();

  for (const pg of pages) {
    console.log(`Capturing mobile: ${pg.name}`);
    await mobilePage.goto(`${BASE_URL}${pg.path}`);
    await mobilePage.waitForLoadState('networkidle');
    // Wait for loading screen to disappear
    await mobilePage.waitForSelector('.fixed.z-\\[100\\]', { state: 'detached', timeout: 3000 }).catch(() => {});
    await new Promise(r => setTimeout(r, 500));

    await mobilePage.screenshot({
      path: path.join(OUTPUT_DIR, `${pg.name}-mobile.png`),
      fullPage: false,
    });
    console.log(`  ✓ ${pg.name}-mobile.png`);
  }
  await mobileContext.close();

  // Desktop screenshots
  console.log('\n--- Desktop Screenshots ---');
  const desktopContext = await browser.newContext({ viewport: DESKTOP_VIEWPORT });
  const desktopPage = await desktopContext.newPage();

  for (const pg of pages) {
    console.log(`Capturing desktop: ${pg.name}`);
    await desktopPage.goto(`${BASE_URL}${pg.path}`);
    await desktopPage.waitForLoadState('networkidle');
    await new Promise(r => setTimeout(r, 300));

    await desktopPage.screenshot({
      path: path.join(OUTPUT_DIR, `${pg.name}-desktop.png`),
      fullPage: true,
    });
    console.log(`  ✓ ${pg.name}-desktop.png`);
  }
  await desktopContext.close();

  await browser.close();

  console.log('\n✅ All screenshots captured!');
  console.log(`Saved to: ${OUTPUT_DIR}`);
  console.log(`Files: ${fs.readdirSync(OUTPUT_DIR).length} screenshots`);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
