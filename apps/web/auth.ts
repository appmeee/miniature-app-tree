import NextAuth from 'next-auth';
import type { NextAuthConfig } from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import Credentials from 'next-auth/providers/credentials';
import Google from 'next-auth/providers/google';
import Discord from 'next-auth/providers/discord';
import { prisma } from '@/lib/db/prisma';
import bcrypt from 'bcryptjs';

// Check if we're on a production HTTPS deployment (not localhost or local dev)
const isProductionHttps = process.env.NEXTAUTH_URL?.startsWith('https://') &&
  !process.env.NEXTAUTH_URL?.includes('localhost') &&
  !process.env.NEXTAUTH_URL?.includes('127.0.0.1') &&
  !process.env.NEXTAUTH_URL?.includes('local.appmeee.com');

// For localhost (including HTTPS localhost), use simple cookie names without prefixes
// __Host- and __Secure- prefixes have strict requirements that don't work well with localhost
const isSecure = process.env.NEXTAUTH_URL?.startsWith('https://') ?? false;

const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma),
  trustHost: true,
  session: {
    strategy: 'jwt'
  },
  // Cookie configuration - use prefixed names only for production HTTPS (not localhost)
  cookies: {
    sessionToken: {
      name: isProductionHttps ? '__Secure-authjs.session-token' : 'authjs.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: isSecure,
      },
    },
    callbackUrl: {
      name: isProductionHttps ? '__Secure-authjs.callback-url' : 'authjs.callback-url',
      options: {
        sameSite: 'lax',
        path: '/',
        secure: isSecure,
      },
    },
    csrfToken: {
      name: isProductionHttps ? '__Host-authjs.csrf-token' : 'authjs.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: isSecure,
      },
    },
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    Discord({
      clientId: process.env.DISCORD_CLIENT_ID!,
      clientSecret: process.env.DISCORD_CLIENT_SECRET!,
    }),
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      authorize: async (credentials) => {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        try {
          // Find user by email
          const user = await prisma.user.findUnique({
            where: { email: credentials.email as string }
          });

          if (!user || !user.password) {
            return null;
          }

          // Verify password
          const isValid = await bcrypt.compare(credentials.password as string, user.password);
          if (!isValid) {
            return null;
          }

          return {
            id: user.id,
            email: user.email || '',
            name: user.name || '',
          };
        } catch (error) {
          console.error('Auth error:', error);
          return null;
        }
      }
    })
  ],
  pages: {
    signIn: '/auth/signin',
    error: '/auth/signin',
  },
  callbacks: {
    jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token) {
        session.user.id = token.id as string;
      }
      return session;
    },
    redirect({ url, baseUrl }) {
      // If we have a callback URL, use it
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      // If callback URL is on same origin, use it
      else if (url.startsWith(baseUrl)) return url;
      // Default redirect to /app after login
      return `${baseUrl}/app`;
    }
  }
};

export const { handlers, signIn, signOut, auth } = NextAuth(authConfig);