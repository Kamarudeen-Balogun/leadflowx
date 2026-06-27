import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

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

  // Supabase session refresh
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
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;

  // ── Page route protection ─────────────────────────────────────────────
  const isProtectedPage = PROTECTED_PAGES.some(p => pathname === p || pathname.startsWith(p + '/'));

  if (isProtectedPage && !user) {
    const loginUrl = new URL('/auth/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect authenticated users away from auth pages (but not from landing)
  if (pathname.startsWith('/auth/') && user && pathname !== '/auth/verify') {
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
