import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { PrismaAdapter } from '@auth/prisma-adapter';
import { prisma } from '@/lib/prisma';
import { authenticateCredentials } from '@/lib/credentials';
import { z } from 'zod';
import { Role, UserStatus } from '@prisma/client';

export const { handlers, signIn, signOut, auth } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // Auth.js v5 rejects requests whose Host header it does not trust. In dev it
  // defaults to trusting localhost, but in a production build every auth call
  // fails with UntrustedHost (login 500s, sessions never resolve). Trust the
  // host so the app works when self-hosted behind a proxy. Set AUTH_TRUST_HOST
  // explicitly instead if you deploy somewhere that rewrites Host.
  trustHost: true,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  pages: {
    signIn: '/login',
    error: '/login',
    newUser: '/register',
  },
  providers: [
    Credentials({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email Address', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (credentials) => {
        const schema = z.object({
          email: z.string().email('Invalid email address'),
          password: z.string().min(8, 'Password must be at least 8 characters'),
        });

        const parsed = schema.safeParse(credentials);
        if (!parsed.success) {
          throw new Error(parsed.error.errors[0].message);
        }

        const { email, password } = parsed.data;

        const result = await authenticateCredentials(email, password);
        if (!result.ok) {
          throw new Error(result.error);
        }

        return {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          role: result.user.role as Role,
          status: result.user.status as UserStatus,
          image: result.user.image,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.status = user.status;
        token.picture = (user as any).image ?? token.picture;
        token.name = user.name ?? token.name;
      }
      if (trigger === 'update') {
        const sessionUser = session?.user as any;
        if (sessionUser?.role) token.role = sessionUser.role as Role;
        if (sessionUser?.status) token.status = sessionUser.status as UserStatus;
        if (sessionUser && 'image' in sessionUser) {
          token.picture = sessionUser.image || null;
        } else if (sessionUser && 'avatarUrl' in sessionUser) {
          token.picture = sessionUser.avatarUrl || null;
        }
        if (sessionUser?.name) token.name = sessionUser.name;
        // Ensure the token reflects the latest avatar from DB when updated.
        if (token.id) {
          try {
            const dbUser = await prisma.user.findUnique({
              where: { id: token.id as string },
              select: { avatarUrl: true, fullName: true, role: true, status: true },
            });
            if (dbUser) {
              token.picture = dbUser.avatarUrl;
              token.name = dbUser.fullName;
              token.role = dbUser.role;
              token.status = dbUser.status;
            }
          } catch {
            /* ignore */
          }
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user = {
          ...session.user,
          id: token.id as string,
          role: token.role as Role,
          status: token.status as UserStatus,
          name: (token.name as string) ?? session.user?.name,
          image: (token.picture as string | null | undefined) ?? session.user?.image,
        } as any;
      }
      return session;
    },
    authorized: async ({ auth }) => {
      // Allow access to public pages
      return !!auth;
    },
  },
});

export type { Session } from 'next-auth';