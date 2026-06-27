import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// API Key authentication + Supabase session middleware

const API_SECRET = process.env.API_SECRET;

// Public paths that don't require authentication
const PUBLIC_PATHS = [
  '/api/webhooks/lead',
  '/api/unsubscribe',
  '/auth/',
  '/api/auth/',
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
  await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Skip auth for public paths
  if (PUBLIC_PATHS.some(path => pathname.startsWith(path))) {
    return supabaseResponse;
  }

  // Skip auth for non-API routes (pages, static files)
  if (!pathname.startsWith('/api/')) {
    return supabaseResponse;
  }

  // If no API_SECRET is configured, allow all requests (dev mode)
  if (!API_SECRET) {
    return supabaseResponse;
  }

  // Allow all browser requests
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
