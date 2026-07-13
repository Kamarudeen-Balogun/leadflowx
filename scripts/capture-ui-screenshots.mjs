import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Viewport configurations
const DESKTOP_VIEWPORT = { width: 1920, height: 1080 };
const MOBILE_VIEWPORT = { width: 375, height: 812 }; // iPhone X dimensions

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const OUTPUT_DIR = path.join(__dirname, '..', 'docs', 'screenshots');
const AUTH_FILE = path.join(__dirname, '..', '.playwright-auth', 'user.json');

// Pages to capture (protected - require auth)
const protectedPages = [
  { name: '01-dashboard', path: '/dashboard' },
  { name: '02-pipeline', path: '/pipeline' },
  { name: '03-agents', path: '/agents' },
  { name: '04-email-setup', path: '/email-setup' },
  { name: '05-settings', path: '/settings' },
  { name: '06-subscription', path: '/settings/subscription' },
  // Leads page requires a specific lead ID - use a test lead ID
  { name: '07-leads', path: '/leads/cmrg53u73001zpk7kitpajt6t' },
];

// Public pages (no auth required)
const publicPages = [
  { name: '00-landing', path: '/' },
  { name: '00-login', path: '/auth/login' },
  { name: '00-signup', path: '/auth/signup' },
  { name: 'privacy', path: '/privacy' },
  { name: 'terms', path: '/terms' },
  { name: 'cookies', path: '/cookies' },
];

/**
 * Dismiss onboarding tour by setting localStorage
 */
async function dismissOnboardingTour(page) {
  await page.evaluate(() => {
    // Set all tour seen flags to prevent onboarding overlay
    localStorage.setItem('leadflowx-tour-seen', 'true');
    localStorage.setItem('agents-tour-seen', 'true');
    localStorage.setItem('workflows-tour-seen', 'true');
    localStorage.setItem('settings-tour-seen', 'true');
    localStorage.setItem('subscription-tour-seen', 'true');
  });
}

/**
 * Set light theme for consistent screenshots
 */
async function setLightTheme(page) {
  await page.evaluate(() => {
    localStorage.setItem('theme', 'light');
    document.documentElement.classList.add('light');
  });
}

/**
 * Hide tooltips and hover states for cleaner screenshots
 */
async function hideTooltipsAndHoverStates(page) {
  await page.evaluate(() => {
    // Hide all tooltips
    const tooltips = document.querySelectorAll('[role="tooltip"], .tooltip, [data-tooltip]');
    tooltips.forEach(el => el.remove());
    
    // Remove hover states by adding a style
    const style = document.createElement('style');
    style.id = 'screenshot-no-hover';
    style.textContent = `
      *:hover { transform: none !important; box-shadow: none !important; }
      [role="tooltip"], .tooltip, [data-tooltip] { display: none !important; }
      .MuiTooltip-popper, [data-radix-tooltip], [data-state="delayed-open"] { display: none !important; }
    `;
    document.head.appendChild(style);
  });
}

/**
 * Wait for page to be fully loaded and stable
 */
async function waitForPageReady(page, timeout = 10000) {
  try {
    await page.waitForLoadState('networkidle', { timeout });
    await page.waitForSelector('.fixed.z-\\[100\\]', { state: 'detached', timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(500);
  } catch (error) {
    console.log('  ⚠ Some elements still loading, proceeding anyway...');
  }
}

/**
 * Capture screenshot for a page with specific viewport
 */
async function captureScreenshot(page, pageInfo, viewportType, outputDir, fullPage = true) {
  const suffix = viewportType === 'mobile' ? 'mobile' : 'desktop';
  console.log(`  Capturing: ${pageInfo.name} (${pageInfo.path}) [${suffix}]`);
  
  try {
    // Navigate to the page first
    await page.goto(`${BASE_URL}${pageInfo.path}`);
    
    // Set light theme for consistent screenshots
    await setLightTheme(page);
    
    // Dismiss onboarding tour before capturing
    await dismissOnboardingTour(page);
    
    // Hide tooltips and hover states
    await hideTooltipsAndHoverStates(page);
    
    // Wait for page to be ready
    await waitForPageReady(page);
    
    const screenshotPath = path.join(outputDir, `${pageInfo.name}-${suffix}.png`);
    await page.screenshot({
      path: screenshotPath,
      fullPage,
    });
    
    console.log(`  ✓ ${pageInfo.name}-${suffix}.png`);
    return true;
  } catch (error) {
    console.error(`  ✗ Failed to capture ${pageInfo.name} [${suffix}]: ${error.message}`);
    return false;
  }
}

/**
 * Check if user is authenticated by trying to access a protected page
 */
async function checkAuth(page) {
  try {
    await page.goto(`${BASE_URL}/dashboard`);
    await page.waitForLoadState('load', { timeout: 5000 });
    
    // Check if we're still on dashboard (not redirected to login)
    const currentUrl = page.url();
    return !currentUrl.includes('/auth/login');
  } catch {
    return false;
  }
}

/**
 * Interactive login - opens browser for user to log in manually
 */
async function performLogin(browser) {
  console.log('\n🔐 No valid authentication found.');
  console.log('   Opening browser for manual login...');
  console.log('   Please log in to your account, then press Enter in this terminal.\n');
  
  // Create context with a proper viewport for the login page
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  
  const page = await context.newPage();
  
  // Navigate to login page
  await page.goto(`${BASE_URL}/auth/login`);
  
  // Wait for page to be fully loaded
  await page.waitForLoadState('networkidle');
  
  // Wait for user to press Enter
  await new Promise(resolve => {
    process.stdin.once('data', () => {
      resolve();
    });
  });
  
  // Save the authentication state
  const authDir = path.dirname(AUTH_FILE);
  if (!fs.existsSync(authDir)) {
    fs.mkdirSync(authDir, { recursive: true });
  }
  
  await context.storageState({ path: AUTH_FILE });
  console.log('  ✓ Authentication state saved!');
  
  await context.close();
  return true;
}

/**
 * Main function to capture all screenshots
 */
async function main() {
  const args = process.argv.slice(2);
  const loginOnly = args.includes('--login');
  const skipLogin = args.includes('--skip-login');
  
  console.log('='.repeat(60));
  console.log('LeadFlow UI Screenshot Capture');
  console.log('='.repeat(60));
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`Output: ${OUTPUT_DIR}`);
  console.log(`Auth file: ${AUTH_FILE}`);
  console.log('');

  // Create output directory
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const browser = await chromium.launch({ 
    headless: false, // Always show browser for login
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    // Check if we have a saved auth state
    let hasAuth = fs.existsSync(AUTH_FILE);
    
    if (hasAuth && !loginOnly) {
      // Verify the auth is still valid
      const testContext = await browser.newContext({ storageState: AUTH_FILE });
      const testPage = await testContext.newPage();
      const isValid = await checkAuth(testPage);
      await testContext.close();
      
      if (!isValid) {
        console.log('⚠ Saved authentication is no longer valid.');
        hasAuth = false;
      }
    }
    
    if (loginOnly || (!hasAuth && !skipLogin)) {
      await performLogin(browser);
      if (loginOnly) {
        console.log('\n✅ Login complete! Now run: npm run screenshots');
        await browser.close();
        return;
      }
    }

    // =====================
    // DESKTOP SCREENSHOTS
    // =====================
    console.log('\n' + '='.repeat(60));
    console.log('🖥️  DESKTOP VIEW (1920x1080)');
    console.log('='.repeat(60));

    // Public pages - use unauthenticated context for login/signup pages
    console.log('\n--- Public Pages (without auth) ---');
    const publicDesktopContext = await browser.newContext({
      viewport: DESKTOP_VIEWPORT,
      colorScheme: 'light', // Force light theme for public pages
    });
    const publicDesktopPage = await publicDesktopContext.newPage();
    for (const pg of publicPages) {
      await captureScreenshot(publicDesktopPage, pg, 'desktop', OUTPUT_DIR, true);
    }
    await publicDesktopContext.close();

    // Protected pages - use authenticated context
    console.log('\n--- Protected Pages (with auth) ---');
    const desktopContext = await browser.newContext({
      viewport: DESKTOP_VIEWPORT,
      storageState: fs.existsSync(AUTH_FILE) ? AUTH_FILE : undefined,
    });
    const desktopPage = await desktopContext.newPage();
    for (const pg of protectedPages) {
      await captureScreenshot(desktopPage, pg, 'desktop', OUTPUT_DIR, true);
    }
    await desktopContext.close();

    // =====================
    // MOBILE SCREENSHOTS
    // =====================
    console.log('\n' + '='.repeat(60));
    console.log('📱 MOBILE VIEW (375x812 - iPhone X)');
    console.log('='.repeat(60));

    // Public pages - use unauthenticated context for login/signup pages
    console.log('\n--- Public Pages (without auth) ---');
    const publicMobileContext = await browser.newContext({
      viewport: MOBILE_VIEWPORT,
      colorScheme: 'light', // Force light theme for public pages
    });
    const publicMobilePage = await publicMobileContext.newPage();
    for (const pg of publicPages) {
      await captureScreenshot(publicMobilePage, pg, 'mobile', OUTPUT_DIR, true);
    }
    await publicMobileContext.close();

    // Protected pages - use authenticated context
    console.log('\n--- Protected Pages (with auth) ---');
    const mobileContext = await browser.newContext({
      viewport: MOBILE_VIEWPORT,
      storageState: fs.existsSync(AUTH_FILE) ? AUTH_FILE : undefined,
    });
    const mobilePage = await mobileContext.newPage();
    for (const pg of protectedPages) {
      await captureScreenshot(mobilePage, pg, 'mobile', OUTPUT_DIR, true);
    }
    await mobileContext.close();

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    throw error;
  } finally {
    await browser.close();
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('✅ Screenshot capture complete!');
  console.log(`Saved to: ${OUTPUT_DIR}`);
  
  const files = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.png'));
  const desktopFiles = files.filter(f => f.includes('-desktop'));
  const mobileFiles = files.filter(f => f.includes('-mobile'));
  
  console.log(`\n📊 Summary:`);
  console.log(`  Desktop screenshots: ${desktopFiles.length}`);
  console.log(`  Mobile screenshots: ${mobileFiles.length}`);
  console.log(`  Total files: ${files.length} screenshots`);
  console.log('='.repeat(60));
}

// Run the script
main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});