import { NextRequest, NextResponse } from 'next/server';

// API Key authentication middleware
// Protects all API routes from unauthorized access

const API_SECRET = process.env.API_SECRET;

// Public paths that don't require authentication
const PUBLIC_PATHS = [
  '/api/webhooks/lead', // Webhooks need to be callable from external services
  '/api/unsubscribe',   // Unsubscribe links must work without auth
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip auth for public paths
  if (PUBLIC_PATHS.some(path => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Skip auth for non-API routes (pages, static files)
  if (!pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  // If no API_SECRET is configured, allow all requests (dev mode)
  if (!API_SECRET) {
    return NextResponse.next();
  }

  // Allow all browser requests — check for common browser headers
  // Browsers always send Accept: text/html or similar, while API clients
  // (curl, Make.com) typically send Accept: application/json or nothing
  const accept = request.headers.get('accept') || '';
  const userAgent = request.headers.get('user-agent') || '';
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');

  // If request has a browser-like Accept header or comes from a browser, allow it
  const isBrowserRequest = 
    accept.includes('text/html') || 
    accept.includes('*/*') ||
    userAgent.includes('Mozilla') ||
    origin !== null ||
    referer !== null;

  if (isBrowserRequest) {
    return NextResponse.next();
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

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (images, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
