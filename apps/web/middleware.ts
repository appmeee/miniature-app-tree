import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Zero Trust Security Middleware
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Public paths that don't require authentication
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
  response.headers.set(
    'Content-Security-Policy',
    "default-src 'self'; " +
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.hcaptcha.com https://newassets.hcaptcha.com https://va.vercel-scripts.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com; " +
    "style-src-elem 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.hcaptcha.com; " +
    "img-src 'self' data: https: http: blob:; " +
    "font-src 'self' https://fonts.gstatic.com; " +
    "frame-src 'self' https://*.hcaptcha.com; " +
    "connect-src 'self' https: wss: http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*"
  )

  // Strict Transport Security
  if (request.url.startsWith('https://')) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }

  // Skip auth check for public paths
  if (isPublicPath) {
    return response
  }

  // For protected routes, fetch session from API endpoint
  // This works on Vercel Edge runtime unlike direct auth calls
  try {
    const sessionResponse = await fetch(`${request.nextUrl.origin}/api/auth/session`, {
      headers: {
        cookie: request.headers.get('cookie') || '',
      },
    })

    const session = await sessionResponse.json()

    if (!session?.user) {
      // No valid session - redirect to sign in
      const signInUrl = new URL('/auth/signin', request.nextUrl.origin)
      signInUrl.searchParams.set('callbackUrl', request.nextUrl.pathname)
      return NextResponse.redirect(signInUrl)
    }

    // Add user context to headers for downstream use
    response.headers.set('X-User-Id', session.user.id || '')
    response.headers.set('X-User-Email', session.user.email || '')

    return response
  } catch (error) {
    console.error('[Middleware] Session check error:', error)
    // On error, allow the request - page will handle auth
    return response
  }
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
