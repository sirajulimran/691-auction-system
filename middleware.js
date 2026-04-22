import { NextResponse } from 'next/server'
import { jwtVerify } from 'jose'
import { TOKEN_COOKIE_NAME, ROLES } from './lib/constants.js'

/**
 * Verifies a JWT using jose — Edge Runtime compatible (no Node.js crypto).
 * Returns the decoded payload or null on any failure.
 *
 * @param {string} token
 * @returns {Promise<object|null>}
 */
async function verifyEdgeToken(token) {
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET)
    const { payload } = await jwtVerify(token, secret, {
      issuer: 'auctioncloud-as',
    })
    return payload
  } catch {
    return null
  }
}

/**
 * Next.js Edge Middleware for AuctionCloud AS.
 *
 * Responsibilities:
 *  1. Auth Guard   — /backoffice/* requires a valid JWT with role='admin'.
 *                    Unauthenticated → redirect /login.
 *                    Authenticated non-admin → redirect /.
 *  2. API Guard    — /api/admin/* requires role='admin' or returns 401 JSON.
 *                    (Fine-grained withAdmin() in route handlers handles 403.)
 *  3. Guest Guard  — /login and /register redirect already-authenticated
 *                    users away: admins → /backoffice, users → /.
 *
 * Token verification is performed directly here using the same verifyToken()
 * logic as withAuth(). Middleware runs on the Edge Runtime so we use only
 * the lightweight jose-compatible path inside token.js.
 *
 * @param {import('next/server').NextRequest} req
 * @returns {NextResponse}
 */
/**
 * Applies hardened security headers to a NextResponse.
 *
 * @param {NextResponse} res - The response to mutate.
 * @returns {NextResponse}   The same response with headers set.
 */
function applySecurityHeaders(res) {
  res.headers.set('X-Content-Type-Options', 'nosniff')
  res.headers.set('X-Frame-Options', 'DENY')
  res.headers.set('X-XSS-Protection', '1; mode=block')
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  return res
}

export async function middleware(req) {
  const { pathname } = req.nextUrl

  // Read the JWT from the httpOnly cookie.
  const tokenCookie = req.cookies.get(TOKEN_COOKIE_NAME)
  const token = tokenCookie?.value ?? null

  // Attempt to decode using jose (Edge Runtime compatible).
  // Returns null on any failure — expired, tampered, missing.
  const user = token ? await verifyEdgeToken(token) : null

  const isAuthenticated = user !== null
  const isAdmin = isAuthenticated && user.role === ROLES.ADMIN

  /* ── 1. Dashboard Guard ──────────────────────────────────────── */
  // Any route that requires a logged-in regular user.
  const dashboardPaths = ['/auctions', '/profile', '/bidding', '/bids']
  const isDashboard = dashboardPaths.some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  )

  if (isDashboard) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', req.url)
      loginUrl.searchParams.set('from', pathname)
      return applySecurityHeaders(NextResponse.redirect(loginUrl))
    }
    return applySecurityHeaders(NextResponse.next())
  }

  /* ── 2. Backoffice Guard ──────────────────────────────────────── */
  if (pathname.startsWith('/backoffice')) {
    if (!isAuthenticated) {
      const loginUrl = new URL('/login', req.url)
      loginUrl.searchParams.set('from', pathname)
      return applySecurityHeaders(NextResponse.redirect(loginUrl))
    }

    if (!isAdmin) {
      // Authenticated but not admin — send to the public dashboard.
      return applySecurityHeaders(NextResponse.redirect(new URL('/', req.url)))
    }

    return applySecurityHeaders(NextResponse.next())
  }

  /* ── 2. API Admin Guard ───────────────────────────────────────── */
  if (pathname.startsWith('/api/admin')) {
    if (!isAuthenticated) {
      return applySecurityHeaders(
        NextResponse.json(
          {
            success: false,
            error: { code: 'AUTH_REQUIRED', message: 'Authentication required.' },
            timestamp: new Date().toISOString(),
          },
          { status: 401 }
        )
      )
    }

    if (!isAdmin) {
      return applySecurityHeaders(
        NextResponse.json(
          {
            success: false,
            error: { code: 'FORBIDDEN', message: 'Admin access required.' },
            timestamp: new Date().toISOString(),
          },
          { status: 403 }
        )
      )
    }

    return applySecurityHeaders(NextResponse.next())
  }

  /* ── 3. Guest Guard ───────────────────────────────────────────── */
  if (pathname === '/login' || pathname === '/register') {
    if (isAdmin) {
      return applySecurityHeaders(NextResponse.redirect(new URL('/backoffice', req.url)))
    }
    if (isAuthenticated) {
      return applySecurityHeaders(NextResponse.redirect(new URL('/', req.url)))
    }
    return applySecurityHeaders(NextResponse.next())
  }

  return applySecurityHeaders(NextResponse.next())
}

/**
 * Middleware path matcher.
 *
 * Excludes Next.js internals (_next/static, _next/image, favicon) and
 * applies only to the routes that need guard logic.
 */
export const config = {
  matcher: [
    // Protected dashboard routes — require authenticated user
    '/auctions/:path*',
    '/auctions',
    '/profile/:path*',
    '/profile',
    '/bidding/:path*',
    '/bidding',
    '/bids/:path*',
    '/bids',
    // Admin routes
    '/backoffice/:path*',
    '/api/admin/:path*',
    // Guest-only routes
    '/login',
    '/register',
  ],
}
