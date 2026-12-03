import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * AI FreshStock — Edge Session Routing Guard
 * 
 * SECURITY NOTICE:
 * This Next.js middleware provides UX convenience by redirecting obviously unauthenticated
 * browsers away from protected route shells before rendering.
 * 
 * THE BACKEND NESTJS GUARDS (AuthGuard, RolesGuard, CsrfGuard) ARE STRICTLY AUTHORITATIVE.
 * Client-side tokens or cookies can be spoofed or expired; all API endpoints enforce
 * cryptographic session hash verification, database expiration checks, and role checks.
 */

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/products',
  '/categories',
  '/suppliers',
  '/purchases',
  '/inventory',
  '/batches',
  '/wastage',
  '/forecasts',
  '/replenishment',
  '/profit-optimisation',
  '/ai-assistant',
  '/reports',
  '/notifications',
  '/users',
  '/audit-logs',
  '/settings',
  '/weighing',
  '/labels',
  '/pos',
  '/receipts',
  '/refunds',
  '/sales',
  '/shift',
  '/cashier',
  '/admin',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = request.cookies.get('freshstock_session');

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  // If attempting to access a protected app route without the HttpOnly session cookie
  if (isProtected && !sessionCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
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
     * - public assets
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
