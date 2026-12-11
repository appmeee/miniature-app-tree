import NextAuth, { CredentialsSignin } from "next-auth";
import type { JWT } from "next-auth/jwt";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Discord from "next-auth/providers/discord";
import { headers } from "next/headers";
import { createHash } from "crypto";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { RateLimiter, rateLimiters } from "@/lib/security/rate-limit";
import { validateTokenVersion } from "@/lib/security/session-guard";
import {
  signInAddressKey,
  signInEmailKeyFor,
} from "@/lib/security/sign-in-limit";
import { isDatabaseConfigured } from "@/lib/site/database-configured";
import { signInRateLimitedCode } from "@/lib/auth/sign-in-codes";
import { authConfig } from "./auth.config";

function hashUserAgent(ua: string): string {
  return createHash("sha256").update(ua).digest("hex").slice(0, 16);
}

class SignInRateLimited extends CredentialsSignin {
  code = signInRateLimitedCode;
}

async function signInRefused(
  limiter: RateLimiter,
  key: string | null,
): Promise<boolean> {
  if (!key) {
    return false;
  }
  const result = await limiter.check(key);
  return !result.allowed;
}

async function tokenVersionIsCurrent(token: JWT): Promise<boolean> {
  if (!isDatabaseConfigured()) {
    return true;
  }
  if (typeof token.id !== "string") {
    return true;
  }
  const tokenVersion =
    typeof token.tokenVersion === "number" ? token.tokenVersion : 0;
  try {
    return await validateTokenVersion(token.id, tokenVersion);
  } catch (error) {
    console.error("Session version check failed:", error);
    return true;
  }
}

// Randomized rotation window (mirrors auth.config.ts for Node.js runtime)
function randomRotationMs(): number {
  const minMs = 3 * 60 * 1000;
  const maxMs = 8 * 60 * 1000;
  return minMs + Math.floor(Math.random() * (maxMs - minMs));
}

/**
 * Full auth configuration with database adapter
 * Extends the Edge-compatible authConfig with Prisma adapter and credentials authorize
 *
 * This is used by API routes and server components (Node.js runtime)
 * The middleware uses authConfig directly for Edge compatibility
 */
export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  // Re-declare providers with full credentials authorize callback
  // (authConfig has a stub authorize that returns null for Edge compatibility)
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
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials, request) => {
        const addressKey = signInAddressKey(request);
        if (await signInRefused(rateLimiters.signInByAddress, addressKey)) {
          throw new SignInRateLimited();
        }

        const emailKey = signInEmailKeyFor(credentials?.email);
        if (!emailKey || !credentials?.password) {
          return null;
        }

        if (await signInRefused(rateLimiters.auth, emailKey)) {
          throw new SignInRateLimited();
        }

        try {
          const user = await prisma.user.findUnique({
            where: { email: credentials.email as string },
          });

          if (!user || !user.password) {
            return null;
          }

          const isValid = await bcrypt.compare(
            credentials.password as string,
            user.password,
          );
          if (!isValid) {
            return null;
          }

          rateLimiters.auth.refund(emailKey);
          if (addressKey) {
            rateLimiters.signInByAddress.refund(addressKey);
          }

          return {
            id: user.id,
            email: user.email || "",
            name: user.name || "",
          };
        } catch (error) {
          console.error("Auth error:", error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    authorized: authConfig.callbacks!.authorized,
    redirect: authConfig.callbacks!.redirect,
    async jwt({ token, user }) {
      if (!user && !(await tokenVersionIsCurrent(token))) {
        return null;
      }

      if (user) {
        token.id = user.id;
        token.nextRotation = Date.now() + randomRotationMs();

        // Fetch tokenVersion from DB on sign-in
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id as string },
          select: { tokenVersion: true },
        });
        token.tokenVersion = dbUser?.tokenVersion ?? 0;

        // Store hashed user-agent for session binding (16 chars, not full UA)
        try {
          const headersList = await headers();
          const ua = headersList.get("user-agent") || "";
          token.userAgent = hashUserAgent(ua);
        } catch {
          token.userAgent = "";
        }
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
        session.tokenVersion = token.tokenVersion as number;
      }
      return session;
    },
  },
});
