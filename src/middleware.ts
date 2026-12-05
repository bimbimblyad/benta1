import NextAuth from 'next-auth';
import authConfig from './auth.config';
import { NextResponse } from 'next/server';

const { auth } = NextAuth(authConfig);

// Public paths that don't require authentication
const publicPaths = [
  '/',
  '/login',
  '/register',
  '/pending-approval',
  '/suspended',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/policies/terms',
  '/policies/privacy',
  '/policies',
  '/policies/academic-integrity',
  '/policies/safe-meetup',
  '/policies/refunds',
  '/policies/seller-rules',
  '/policies/escrow',
  '/policies/trust-score',
  '/policies/verification',
  '/api/auth/register',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/signin',
  '/api/auth/signout',
  '/api/auth/callback',
  '/api/auth/csrf',
  '/api/auth/session',
  '/api/auth/providers',
];

// Paths that require VERIFIED status (not just authenticated)
const verifiedPaths = [
  '/home',
  '/marketplace',
  '/sell',
  '/cart',
  '/checkout',
  '/orders',
  '/needs',
  '/tutoring',
  '/events',
  '/businesses',
  '/safe-map',
  '/messages',
  '/notifications',
  '/profile',
  '/trust-score',
  '/settings',
  '/wallet',
  '/assistant',
];

// Admin-only paths
const adminPaths = ['/admin'];

export default auth((req) => {
  const { nextUrl, auth: session } = req;
  const path = nextUrl.pathname;

  // Allow static files, api routes (except auth), and Next.js internals
  if (
    path.startsWith('/_next') ||
    (path.startsWith('/api/') && !path.startsWith('/api/auth')) ||
    path.startsWith('/public') ||
    path.includes('.') // files with extensions
  ) {
    return NextResponse.next();
  }

  // Check if path is public
  const isPublic = publicPaths.some((p) => path === p || path.startsWith(p + '/'))
    // Event detail pages are public so the like count is visible to everyone;
    // the like button itself asks sign-ins to log in before interacting.
    || /^\/events\/[^/]+/.test(path);
  if (isPublic) {
    return NextResponse.next();
  }

  // Check if user is authenticated
  if (!session?.user) {
    const loginUrl = new URL('/login', nextUrl.origin);
    loginUrl.searchParams.set('callbackUrl', path);
    return NextResponse.redirect(loginUrl);
  }

  const userStatus = (session.user as any).status;
  const userRole = (session.user as any).role;

  // Suspended/banned accounts are shown one clear explanation, then signed out.
  if ((userStatus === 'SUSPENDED' || userStatus === 'BANNED') && path !== '/suspended') {
    return NextResponse.redirect(new URL('/suspended', nextUrl.origin));
  }

  // Check if path requires VERIFIED status
  const requiresVerified = verifiedPaths.some((p) => path === p || path.startsWith(p + '/'));
  if (requiresVerified && userStatus !== 'VERIFIED') {
    // Redirect unverified users to pending-approval page
    return NextResponse.redirect(new URL('/pending-approval', nextUrl.origin));
  }

  // Check admin paths
  const isAdminPath = adminPaths.some((p) => path === p || path.startsWith(p + '/'));
  if (isAdminPath && userRole !== 'ADMIN') {
    return NextResponse.redirect(new URL('/home', nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (metadata files)
     */
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.png$).*)',
  ],
};