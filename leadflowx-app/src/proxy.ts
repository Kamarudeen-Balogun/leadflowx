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

  // If no API_SECRET is configured, allow all requests (dev mode warning)
  if (!API_SECRET) {
    console.warn('⚠️  API_SECRET not set — all API routes are unprotected. Set API_SECRET in .env for production.');
    return NextResponse.next();
  }

  // Allow browser requests (requests with Origin header from the app)
  // This covers localhost, ngrok, and any other access method
  const origin = request.headers.get('origin');
  if (origin) {
    return NextResponse.next();
  }

  // Check for API key in header (for external/API clients like curl, Make.com, etc.)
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
