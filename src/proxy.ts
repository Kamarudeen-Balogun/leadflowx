import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { RateLimiters } from '@/lib/rate-limit';
import { getSessionFromCookies } from '@/lib/session';
import { isPublicPage } from '@/lib/public-paths';
import { timingSafeEqual } from '@/lib/constant-time';

const API_SECRET = process.env.API_SECRET;

// Public paths that don't require authentication
const PUBLIC_PATHS = [
  '/auth/',
  '/api/auth/',
  '/api/webhooks/lead',
  '/api/unsubscribe',
];

// Page prefixes reachable while logged out live in src/lib/public-paths.ts
// (shared with the client DataProvider so the two can't drift). This is a
// DEFAULT-DENY gate: any page route (non-API) not covered by isPublicPage()
// requires a valid session. This replaced an earlier allow-list of
// PROTECTED_PAGES, which let unlisted pages (workflows, scheduling,
// notifications, analytics, …) render with no session — the root cause of
// users ending up "inside" the app unauthenticated.

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  // Static files in /public (logo, favicon, PWA icons, manifest.json,
  // widget.js, robots.txt, sitemap.xml, …) are not pages and must serve to
  // everyone, logged out included. They always carry a file extension; app
  // page routes never do, and API routes are handled below. The `config.matcher`
  // above already skips these, but guard here too: if the matcher is ever
  // loosened, the default-deny page gate must NEVER 307 an asset to /auth/login
  // (that is what broke the logo on the landing page and in emails).
  if (!pathname.startsWith('/api/') && /\.[a-zA-Z0-9]+$/.test(pathname)) {
    return supabaseResponse;
  }

  // Validate session from signed cookie
  const session = await getSessionFromCookies({
    get: (name) => {
      const cookie = request.cookies.get(name);
      return cookie ? { value: cookie.value } : undefined;
    },
  });

  // Session validated — pages load for authenticated users
  // API routes verify the session cookie directly via getAuthContext()

  // ── Security headers ──────────────────────────────────────────────────
  supabaseResponse.headers.set('X-Frame-Options', 'DENY');
  supabaseResponse.headers.set('X-Content-Type-Options', 'nosniff');
  supabaseResponse.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  supabaseResponse.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  supabaseResponse.headers.set('X-XSS-Protection', '1; mode=block');
  supabaseResponse.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  // ── Supabase session cookie refresh (for Supabase client-side use) ────
  // Only worth doing on PAGE navigations that actually carry a session. API and
  // cron routes authenticate via getAuthContext()/Bearer using our own signed
  // cookie (see note above) and never read this refreshed Supabase cookie, so
  // running the network getUser() for them was pure waste — it fired on every
  // cron tick (~hundreds/day) and every client poll (notifications, queue, chat).
  // Skipping it there is the single biggest Fluid-CPU reduction; pages still get
  // the refresh. Public/no-session page loads have no cookie to refresh either.
  const isApiRoute = pathname.startsWith('/api/');
  if (!isApiRoute && session) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              request.cookies.set(name, value);
              supabaseResponse.cookies.set(name, value, {
                ...options,
                secure: true,
                sameSite: 'lax',
                path: '/',
              });
            });
          },
        },
      }
    );

    // Try to refresh Supabase session (non-blocking, won't fail the request)
    // Wrap in try-catch to handle SSL/network errors gracefully
    // Use a timeout to prevent hanging on slow connections
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      await Promise.race([
        supabase.auth.getUser(),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Supabase auth timeout')), 5000)
        )
      ]).finally(() => clearTimeout(timeoutId));
    } catch (error: any) {
      // Handle SSL/network errors gracefully
      // Log the error but don't fail the request
      if (error.message === 'Supabase auth timeout') {
        console.warn('[Proxy] Supabase auth request timed out after 5s');
      } else if (error.cause?.code === 'UND_ERR_SOCKET') {
        // Socket closed by remote - common during development with hot reload
        console.warn('[Proxy] Socket closed during Supabase auth refresh (non-critical)');
      } else {
        console.warn('[Proxy] Network error refreshing Supabase session:', error.message);
      }
    }
  }

  // ── Rate limiting ────────────────────────────────────────────────────
  // Disabled for testing — set RATE_LIMITING_ENABLED=true in .env for production
  const rateLimitingEnabled = process.env.RATE_LIMITING_ENABLED === 'true';

  if (rateLimitingEnabled) {
    if (pathname.startsWith('/auth/') || pathname.startsWith('/api/auth/')) {
      const result = await RateLimiters.auth(request);
      if (!result.success) {
        return NextResponse.json(
          { error: 'Too many requests', message: 'Please try again later' },
          { status: 429, headers: { 'Retry-After': String(result.reset), ...Object.fromEntries(result.headers.entries()) } }
        );
      }
    }

    if (pathname.startsWith('/api/')) {
      const result = await RateLimiters.public(request);
      if (!result.success) {
        return NextResponse.json(
          { error: 'Too many requests', message: 'Rate limit exceeded' },
          { status: 429, headers: { 'Retry-After': String(result.reset), ...Object.fromEntries(result.headers.entries()) } }
        );
      }
    }
  }

  // ── Page route protection (default-deny) ─────────────────────────────
  // Any non-API page that isn't explicitly public requires a session. The
  // signature/expiry are verified here; deeper checks (user exists, email
  // verified, membership) run server-side in getAuthContext.
  const isPage = !pathname.startsWith('/api/');
  const isProtectedPage = isPage && !isPublicPage(pathname);

  if (isProtectedPage && !session) {
    const loginUrl = new URL('/auth/login', request.url);
    const returnTo = pathname + request.nextUrl.search;
    if (returnTo && returnTo !== '/') loginUrl.searchParams.set('next', returnTo);
    return NextResponse.redirect(loginUrl);
  }

  // ── Trial expiry check ────────────────────────────────────────────────
  if (isProtectedPage && session && pathname !== '/subscription') {
    try {
      const supabaseCheck = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() { return request.cookies.getAll(); },
            setAll() {},
          },
        }
      );
      const { data: userRecord } = await supabaseCheck
        .from('users')
        .select('organizations!inner(plan, trialEndsAt)')
        .eq('id', session.userId)
        .single();

      const org = (userRecord as any)?.organizations;
      if (org && org.plan === 'free' && org.trialEndsAt && new Date(org.trialEndsAt) < new Date()) {
        return NextResponse.redirect(new URL('/subscription', request.url));
      }
    } catch (error: any) {
      // Handle SSL/network errors gracefully
      // Log the error but don't fail the request
      console.warn('[Proxy] SSL/Network error checking trial expiry:', error.message);
    }
  }

  // Redirect authenticated users away from auth pages (but not landing/verify/welcome).
  // /auth/welcome is a post-signup step: by the time we land here set-session has
  // already run, so a session exists — but it must NOT be treated like the
  // login/signup pages, or the signup flow's router.push('/auth/welcome') gets
  // immediately bounced to /dashboard and the welcome + onboarding hand-off is
  // skipped. Same applies to the Google path (/auth/callback → /auth/welcome).
  if (
    pathname.startsWith('/auth/') &&
    session &&
    pathname !== '/auth/verify' &&
    pathname !== '/auth/welcome'
  ) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Skip API auth for public paths
  if (PUBLIC_PATHS.some(path => pathname.startsWith(path))) {
    return supabaseResponse;
  }

  // Skip API auth for non-API routes
  if (!pathname.startsWith('/api/')) {
    return supabaseResponse;
  }

  // If no API_SECRET configured, allow all (dev mode)
  if (!API_SECRET) {
    return supabaseResponse;
  }

  // Allow browser requests
  const accept = request.headers.get('accept') || '';
  const userAgent = request.headers.get('user-agent') || '';
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');

  const isBrowserRequest =
    accept.includes('text/html') ||
    accept.includes('*/*') ||
    userAgent.includes('Mozilla') ||
    origin !== null ||
    referer !== null;

  if (isBrowserRequest) {
    return supabaseResponse;
  }

  // External API clients must provide API key
  const authHeader = request.headers.get('x-api-key');
  const authQuery = request.nextUrl.searchParams.get('api_key');
  const providedKey = authHeader || authQuery;

  if (!providedKey || !API_SECRET || !timingSafeEqual(providedKey, API_SECRET)) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Invalid or missing API key' },
      { status: 401 }
    );
  }

  return supabaseResponse;
}

export const config = {
  // Skip middleware for Next internals AND for any request whose path has a file
  // extension (static assets: logo.svg, logo.png, favicon.svg, widget.js,
  // manifest.json, robots.txt, sitemap.xml, PWA icons, …). The previous pattern
  // was over-escaped — the JS string '\\\\.' compiled to the regex '\\.' (a
  // literal backslash + any char), which never matches a real URL path, so the
  // exclusion silently did nothing and EVERY static asset fell through to the
  // default-deny page gate and 307-redirected to /auth/login. That broke the
  // platform logo everywhere (site + email fallback), the embed widget, robots,
  // sitemap and the favicon. `\\.[\\w]+$` here is a single JS-escaped backslash,
  // i.e. the regex `\.[\w]+$` = "a dot then filename chars at end of path".
  matcher: [
    '/((?!_next/static|_next/image|.*\\.[\\w]+$).*)',
  ],
};
