import { NextResponse } from 'next/server'
import { TOKEN_COOKIE_NAME } from '@/lib/constants'

/**
 * POST /api/auth/logout
 *
 * Clears the authentication cookie, effectively logging out the user.
 * Stateless — does not invalidate the JWT server-side (tokens expire
 * naturally per JWT_EXPIRY). If revocation is needed in future, add
 * a token denylist in Redis.
 *
 * @returns {Response} 200 with success message.
 */
export async function POST() {
  const response = NextResponse.json(
    {
      success: true,
      data: null,
      message: 'Logged out successfully',
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  )

  // Clear the cookie by setting maxAge to 0.
  // MUST use identical attributes to the login cookie (sameSite, secure, path)
  // otherwise the browser treats them as different cookies and the original
  // auth cookie is never deleted.
  response.cookies.set(TOKEN_COOKIE_NAME, '', {
    httpOnly: true,
    secure:   true,   // must match login: secure=true required for sameSite=none
    sameSite: 'none', // must match login: needed for iframe/cross-site preview
    path:     '/',
    maxAge:   0,
  })

  return response
}
