import type { NextAuthConfig } from 'next-auth';

/**
 * Edge-safe auth config used only by middleware. It decodes the JWT and maps
 * role/status onto the session; it must NOT import Prisma or any Node-only
 * module because Vercel runs middleware on the Edge runtime.
 */
export default {
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: '/login',
    error: '/login',
    newUser: '/register',
  },
  providers: [],
  callbacks: {
    session({ session, token }) {
      if (token && session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).status = token.status;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
