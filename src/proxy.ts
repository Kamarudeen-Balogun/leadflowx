import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { rateLimit, AUTH_RATE_LIMIT, API_RATE_LIMIT } from '@/lib/rate-limit';
import { getSessionFromCookies } from '@/lib/session';

const API_SECRET = process.env.API_SECRET;

// Public paths that don't require authentication
const PUBLIC_PATHS = [
  '/auth/',
  '/api/auth/',
  '/api/webhooks/lead',
  '/api/unsubscribe',
  '/api/sentiment',
];

// App pages that require authentication
const PROTECTED_PAGES = [
  '/dashboard',
  '/pipeline',
  '/agents',
  '/leads',
  '/duplicates',
  '/email-setup',
  '/settings',
];

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { pathname } = request.nextUrl;

  // Validate session from signed cookie
  const session = getSessionFromCookies({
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

  // ── Rate limiting ────────────────────────────────────────────────────
  // Disabled for testing — set RATE_LIMITING_ENABLED=true in .env for production
  const rateLimitingEnabled = process.env.RATE_LIMITING_ENABLED === 'true';

  if (rateLimitingEnabled) {
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || 'unknown';

    if (pathname.startsWith('/auth/') || pathname.startsWith('/api/auth/')) {
      const limit = await rateLimit(`auth:${clientIp}`, AUTH_RATE_LIMIT.max, AUTH_RATE_LIMIT.window);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Too many requests', message: 'Please try again later' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil((limit.resetAt - Date.now()) / 1000)), 'X-RateLimit-Limit': String(limit.limit), 'X-RateLimit-Remaining': String(limit.remaining) } }
        );
      }
    }

    if (pathname.startsWith('/api/')) {
      const limit = await rateLimit(`api:${clientIp}`, API_RATE_LIMIT.max, API_RATE_LIMIT.window);
      if (!limit.allowed) {
        return NextResponse.json(
          { error: 'Too many requests', message: 'Rate limit exceeded' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil((limit.resetAt - Date.now()) / 1000)), 'X-RateLimit-Limit': String(limit.limit), 'X-RateLimit-Remaining': String(limit.remaining) } }
        );
      }
    }
  }

  // ── Page route protection ─────────────────────────────────────────────
  const isProtectedPage = PROTECTED_PAGES.some(p => pathname === p || pathname.startsWith(p + '/'));

  if (isProtectedPage && !session) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // ── Trial expiry check ────────────────────────────────────────────────
  if (isProtectedPage && session && pathname !== '/settings/subscription') {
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
        return NextResponse.redirect(new URL('/settings/subscription', request.url));
      }
    } catch (error: any) {
      // Handle SSL/network errors gracefully
      // Log the error but don't fail the request
      console.warn('[Proxy] SSL/Network error checking trial expiry:', error.message);
    }
  }

  // Redirect authenticated users away from auth pages (but not from landing)
  if (pathname.startsWith('/auth/') && session && pathname !== '/auth/verify') {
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

  if (!providedKey || providedKey !== API_SECRET) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'Invalid or missing API key' },
      { status: 401 }
    );
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
