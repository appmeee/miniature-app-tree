import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { getToken } from 'next-auth/jwt'

// Zero Trust Security Middleware
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Public paths that don't require authentication
  const publicPaths = ['/auth/signin', '/auth/error', '/api/auth']
  const isPublicPath = publicPaths.some(path => pathname.startsWith(path))

  // Security Headers (applied to all responses)
  const response = NextResponse.next()

  // Implement security headers
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-XSS-Protection', '1; mode=block')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self' https://api.openai.com https://*.supabase.co wss://*.supabase.co https://api.slack.com https://discord.com"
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

  // Zero Trust: Verify authentication for every request
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })

  if (!token && !demoUserCookie) {
    // No valid session - redirect to sign in
    const signInUrl = new URL('/auth/signin', request.url)
    signInUrl.searchParams.set('callbackUrl', request.url)
    return NextResponse.redirect(signInUrl)
  }

  // Validate session expiry (only for real token, not demo)
  if (token && token.exp && Date.now() >= token.exp * 1000) {
    // Session expired - redirect to sign in
    const signInUrl = new URL('/auth/signin', request.url)
    signInUrl.searchParams.set('callbackUrl', request.url)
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