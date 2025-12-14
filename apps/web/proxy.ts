import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Zero Trust Security Proxy (formerly middleware)
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Debug: Log cookies for auth debugging
  const cookies = request.cookies.getAll()
  const authCookies = cookies.filter(c => c.name.includes('auth') || c.name.includes('session'))
  if (pathname === '/app') {
    console.log('[Proxy] Cookies for /app:', authCookies.map(c => c.name))
  }

  // Public paths that don't require authentication
  // Note: /api/matrix routes handle their own auth - don't redirect to HTML signin page
  // /api/monitoring/health is needed for server startup health checks
  const publicPaths = ['/', '/auth/signin', '/auth/signup', '/auth/error', '/api/auth', '/api/matrix', '/api/monitoring/health', '/.well-known', '/status', '/download', '/privacy', '/terms']
  const isPublicPath = publicPaths.some(path =>
    path === '/' ? pathname === '/' : pathname.startsWith(path)
  )

  // Security Headers (applied to all responses)
  const response = NextResponse.next()

  // Implement security headers
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  // CSP updated for desktop app - allow localhost connections and hCaptcha
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.hcaptcha.com https://newassets.hcaptcha.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com; " +
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com; " +
    "img-src 'self' data: https: http: blob:; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "frame-src 'self' https://*.hcaptcha.com; " +
    "connect-src 'self' http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:* https://api.openai.com https://*.supabase.co wss://*.supabase.co https://api.slack.com https://discord.com https://*.discord.gg wss://*.discord.gg https://*.matrix.org wss://*.matrix.org http://localhost:8008 ws://localhost:8008 https://*.hcaptcha.com"
  )

  // Strict Transport Security
  if (request.url.startsWith('https://')) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }

  // Skip auth check for public paths
  if (isPublicPath) {
    return response
  }

  // Check for demo user first
  const demoUserCookie = request.cookies.get('demo-user')

  // Determine cookie name - must match auth.ts logic
  // Use __Secure- prefix only for production HTTPS that's NOT localhost
  const isProductionHttps = process.env.NEXTAUTH_URL?.startsWith('https://') &&
    !process.env.NEXTAUTH_URL?.includes('localhost') &&
    !process.env.NEXTAUTH_URL?.includes('127.0.0.1');
  const cookieName = isProductionHttps ? '__Secure-authjs.session-token' : 'authjs.session-token';

  // Zero Trust: Verify authentication for every request
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
    cookieName,
  })

  if (pathname === '/app') {
    console.log('[Proxy] Token check for /app:', token ? `Found (user: ${token.email})` : 'NOT FOUND')
  }

  if (!token && !demoUserCookie) {
    // No valid session - redirect to sign in
    // Use NEXTAUTH_URL for proper URL construction when behind a proxy
    const baseUrl = process.env.NEXTAUTH_URL || request.nextUrl.origin
    const signInUrl = new URL('/auth/signin', baseUrl)
    const callbackUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, baseUrl)
    signInUrl.searchParams.set('callbackUrl', callbackUrl.toString())
    return NextResponse.redirect(signInUrl)
  }

  // Validate session expiry (only for real token, not demo)
  if (token && token.exp && Date.now() >= token.exp * 1000) {
    // Session expired - redirect to sign in
    const baseUrl = process.env.NEXTAUTH_URL || request.nextUrl.origin
    const signInUrl = new URL('/auth/signin', baseUrl)
    const callbackUrl = new URL(request.nextUrl.pathname + request.nextUrl.search, baseUrl)
    signInUrl.searchParams.set('callbackUrl', callbackUrl.toString())
    signInUrl.searchParams.set('error', 'SessionExpired')
    return NextResponse.redirect(signInUrl)
  }

  // Add user context to headers for downstream use
  if (token) {
    response.headers.set('X-User-Id', token.sub || '')
    response.headers.set('X-User-Email', token.email || '')
  } else if (demoUserCookie) {
    response.headers.set('X-User-Id', 'demo-user-1')
    response.headers.set('X-User-Email', 'demo@appmeee.com')
  }

  // Log access for audit trail
  const userEmail = token?.email || (demoUserCookie ? 'demo@appmeee.com' : 'unknown')
  console.log(`[AUDIT] ${new Date().toISOString()} - User ${userEmail} accessed ${pathname}`)

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}