import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import type { NextFetchEvent, NextMiddleware, NextRequest } from "next/server";
import { authConfig } from "./auth.config";
import { locales, defaultLocale, type Locale } from "@/lib/i18n/config";
import { isDatabaseConfigured } from "@/lib/site/database-configured";
import {
  siteDatabaseHeader,
  siteWithoutDatabase,
} from "@/lib/site/site-database-header";

// Get locale from pathname (e.g., /en/app -> 'en')
function getLocaleFromPathname(pathname: string): Locale | null {
  const segments = pathname.split("/");
  const maybeLocale = segments[1];
  if (locales.includes(maybeLocale as Locale)) {
    return maybeLocale as Locale;
  }
  return null;
}

// Get preferred locale from cookie, Accept-Language header, or default
function getPreferredLocale(request: NextRequest): Locale {
  // First check for saved preference in cookie
  const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value;
  if (cookieLocale && locales.includes(cookieLocale as Locale)) {
    return cookieLocale as Locale;
  }

  // Fall back to Accept-Language header
  const acceptLanguage = request.headers.get("accept-language");
  if (!acceptLanguage) return defaultLocale;

  // Parse Accept-Language header (e.g., "en-US,en;q=0.9,es;q=0.8")
  const languages = acceptLanguage
    .split(",")
    .map((lang) => {
      const [code, qValue] = lang.trim().split(";q=");
      return {
        code: code.split("-")[0].toLowerCase(),
        q: qValue ? parseFloat(qValue) : 1,
      };
    })
    .sort((a, b) => b.q - a.q);

  // Find first matching locale
  for (const { code } of languages) {
    if (locales.includes(code as Locale)) {
      return code as Locale;
    }
  }

  return defaultLocale;
}

// Apply security headers to response
function applySecurityHeaders(
  request: NextRequest,
  response: NextResponse,
): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(self), geolocation=()",
  );
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.hcaptcha.com https://newassets.hcaptcha.com https://va.vercel-scripts.com https://*.google.com https://*.gstatic.com https://accounts.google.com https://static.cloudflareinsights.com; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com https://*.google.com https://*.gstatic.com; " +
      "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com https://*.google.com https://*.gstatic.com; " +
      "img-src 'self' data: https: http: blob:; " +
      "font-src 'self' https://fonts.gstatic.com https://*.google.com; " +
      "frame-src 'self' https://*.hcaptcha.com https://accounts.google.com https://*.google.com https://*.youtube.com https://*.gstatic.com; " +
      "connect-src 'self' https://appmeee.com wss://appmeee.com https://*.appmeee.com wss://*.appmeee.com http://localhost:* ws://localhost:* https://*.supabase.co wss://*.supabase.co https://discord.com https://*.discord.com https://slack.com https://*.slack.com https://api.openai.com http://livekit:* ws://livekit:* wss://livekit:* https://*.livekit.cloud wss://*.livekit.cloud https://*.giphy.com",
  );
  if (request.url.startsWith("https://")) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  return response;
}

// Zero Trust Security Middleware
function handleRequest(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  // Skip locale handling for API routes, static files, and Vercel system paths
  if (
    pathname.startsWith("/api/") ||
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/_vercel/")
  ) {
    return applySecurityHeaders(request, NextResponse.next());
  }

  // Check if pathname already has a locale
  const pathnameLocale = getLocaleFromPathname(pathname);

  // If no locale in URL, redirect to locale-prefixed version
  if (!pathnameLocale) {
    const locale = getPreferredLocale(request);
    // Use nextUrl to preserve the original host (www vs non-www)
    const newUrl = request.nextUrl.clone();
    newUrl.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(newUrl);
  }

  // Create response with security headers
  const response = applySecurityHeaders(request, NextResponse.next());

  // Add locale to response headers for downstream use
  response.headers.set("X-Locale", pathnameLocale);

  // Auth is handled by NextAuth's authorized callback in auth.config.ts
  // The `auth` wrapper automatically checks the session and either:
  // - Allows the request if authorized callback returns true
  // - Redirects to signIn page if returns false
  //
  // We can access the session via request.auth (injected by NextAuth)
  // User identity available via session API, not exposed in HTTP headers

  return response;
}

const handleRequestAfterSessionCheck: NextMiddleware = (request) =>
  handleRequest(request);

let middlewareWithSessionCheck: NextMiddleware | null = null;

function sessionCheckedMiddleware(): NextMiddleware {
  if (middlewareWithSessionCheck) {
    return middlewareWithSessionCheck;
  }
  // Create NextAuth middleware instance (Edge-compatible, no database access)
  const { auth } = NextAuth(authConfig);
  middlewareWithSessionCheck = auth(handleRequestAfterSessionCheck);
  return middlewareWithSessionCheck;
}

const databaseFreeApiRoutes = ["/api/contact-sales"];

function respondWithoutDatabase(request: NextRequest): NextResponse {
  return applySecurityHeaders(
    request,
    NextResponse.json(
      { error: "This site has no database configured." },
      { status: 503 },
    ),
  );
}

function isSessionRequest(request: NextRequest): boolean {
  return (
    request.method === "GET" && request.nextUrl.pathname === "/api/auth/session"
  );
}

function respondSignedOut(request: NextRequest): NextResponse {
  return applySecurityHeaders(
    request,
    NextResponse.json(null, {
      headers: { [siteDatabaseHeader]: siteWithoutDatabase },
    }),
  );
}

const publicPagesThatNeedADatabase = ["auth", "status"];

async function needsADatabase(
  request: NextRequest,
  locale: Locale,
): Promise<boolean> {
  const { pathname } = request.nextUrl;
  const isPublicPageThatNeedsADatabase = publicPagesThatNeedADatabase.some(
    (page) => {
      const pagePath = `/${locale}/${page}`;
      return pathname === pagePath || pathname.startsWith(`${pagePath}/`);
    },
  );
  if (isPublicPageThatNeedsADatabase) {
    return true;
  }
  const signedOutVisitorAllowed = await authConfig.callbacks?.authorized?.({
    auth: null,
    request,
  });
  return signedOutVisitorAllowed !== true;
}

function redirectToSetup(request: NextRequest, locale: Locale): NextResponse {
  const setupUrl = request.nextUrl.clone();
  setupUrl.pathname = `/${locale}/setup`;
  setupUrl.search = "";
  return applySecurityHeaders(request, NextResponse.redirect(setupUrl));
}

async function handleRequestWithoutDatabase(
  request: NextRequest,
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (isSessionRequest(request)) {
    return respondSignedOut(request);
  }

  if (
    pathname.startsWith("/api/") &&
    !databaseFreeApiRoutes.includes(pathname)
  ) {
    return respondWithoutDatabase(request);
  }

  const locale = getLocaleFromPathname(pathname);
  if (locale && (await needsADatabase(request, locale))) {
    return redirectToSetup(request, locale);
  }

  return applySecurityHeaders(request, handleRequest(request));
}

export default function middleware(
  request: NextRequest,
  event: NextFetchEvent,
) {
  if (isDatabaseConfigured()) {
    return sessionCheckedMiddleware()(request, event);
  }
  return handleRequestWithoutDatabase(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt$|sitemap.xml$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    "/api/:path*",
  ],
};
