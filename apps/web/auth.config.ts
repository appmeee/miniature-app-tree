import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Discord from "next-auth/providers/discord";
import { locales, defaultLocale } from "@/lib/i18n/config";

// Randomized rotation window: 3-8 minutes (unpredictable to attackers)
function randomRotationMs(): number {
  const minMs = 3 * 60 * 1000;
  const maxMs = 8 * 60 * 1000;
  return minMs + Math.floor(Math.random() * (maxMs - minMs));
}

const localePattern = locales.join("|");

// Check if we're on a production HTTPS deployment (not localhost or local dev)
// Uses URL parsing for proper hostname validation
function isLocalDevUrl(urlStr: string | undefined): boolean {
  if (!urlStr) return false;
  try {
    const url = new URL(urlStr);
    return (
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "local.appmeee.com"
    );
  } catch {
    return false;
  }
}

const isProductionHttps =
  process.env.NEXTAUTH_URL?.startsWith("https://") &&
  !isLocalDevUrl(process.env.NEXTAUTH_URL);

// For localhost (including HTTPS localhost), use simple cookie names without prefixes
const isSecure = process.env.NEXTAUTH_URL?.startsWith("https://") ?? false;

/**
 * Auth configuration that is Edge-compatible (no database adapter)
 * Used by middleware for session verification
 *
 * Note: This config is shared between middleware (Edge) and the main auth.ts (Node)
 * The main auth.ts adds the PrismaAdapter on top of this config
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60, // 1 hour hard limit (was 30-day default)
  },
  // Cookie configuration - use prefixed names only for production HTTPS (not localhost)
  cookies: {
    sessionToken: {
      name: isProductionHttps
        ? "__Secure-authjs.session-token"
        : "authjs.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isSecure,
      },
    },
    callbackUrl: {
      name: isProductionHttps
        ? "__Secure-authjs.callback-url"
        : "authjs.callback-url",
      options: {
        sameSite: "lax",
        path: "/",
        secure: isSecure,
      },
    },
    csrfToken: {
      name: isProductionHttps
        ? "__Host-authjs.csrf-token"
        : "authjs.csrf-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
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
    // Credentials provider - authorize is handled in main auth.ts with database access
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      // Note: authorize callback is defined in auth.ts where we have database access
      authorize: async () => null,
    }),
  ],
  pages: {
    signIn: "/auth/signin",
    error: "/auth/signin",
  },
  callbacks: {
    // Determine if user is authorized to access the route
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const pathname = nextUrl.pathname;

      // API routes handle their own auth — let them through to avoid
      // redirect loops (the authorized callback runs before the
      // middleware body's /api/ early-return)
      if (pathname.startsWith("/api/")) return true;

      // Extract locale from pathname
      const localeMatch = pathname.match(new RegExp(`^/(${localePattern})`));
      const pathnameWithoutLocale = localeMatch
        ? pathname.replace(`/${localeMatch[1]}`, "") || "/"
        : pathname;

      // Public paths that don't require authentication
      const publicPaths = [
        "/",
        "/auth/signin",
        "/auth/signup",
        "/auth/error",
        "/.well-known",
        "/status",
        "/download",
        "/privacy",
        "/terms",
        "/pricing",
        "/contact",
        "/setup",
      ];
      const isPublicPath = publicPaths.some((path) =>
        path === "/"
          ? pathnameWithoutLocale === "/"
          : pathnameWithoutLocale.startsWith(path),
      );

      if (isPublicPath) return true;
      if (isLoggedIn) return true;

      // Not logged in and trying to access protected route
      return false;
    },
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.nextRotation = Date.now() + randomRotationMs();
      }
      // Randomized rotation: changing nextRotation triggers cookie rewrite
      if (token.nextRotation && Date.now() > token.nextRotation) {
        token.nextRotation = Date.now() + randomRotationMs();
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
      // Extract locale from URL (handles both relative and absolute URLs)
      const localeMatch = url.match(new RegExp(`/(${localePattern})(?:/|$)`));
      const locale = localeMatch ? localeMatch[1] : defaultLocale;

      // If relative path with locale, use it directly
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      // If absolute URL on same origin, use it
      if (url.startsWith(baseUrl)) return url;
      // Default redirect to /{locale}/app after login
      return `${baseUrl}/${locale}/app`;
    },
  },
};
