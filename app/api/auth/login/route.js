import { NextResponse } from 'next/server'
import { login } from '@/lib/services/authService'
import { validate, loginSchema } from '@/lib/validate'
import { jsonError, jsonFromAppError } from '@/lib/response'
import { isAppError } from '@/lib/errors'
import { TOKEN_COOKIE_NAME } from '@/lib/constants'
import { authLimiter } from '@/lib/rateLimit'

const IS_PROD = process.env.NODE_ENV === 'production'

/**
 * POST /api/auth/login
 *
 * Authenticates a user and issues a JWT stored in an httpOnly cookie.
 * Also returns the token in the response body for clients that prefer
 * Bearer-header authentication (e.g. mobile / API consumers).
 *
 * @param {Request} req - Incoming request with JSON body { email, password }.
 * @returns {Response} 200 with { user, token } on success, 400/401 on failure.
 */
export async function POST(req) {
  try {
    authLimiter.check(req)
    const body = await req.json()

    const { ok, data, errors } = validate(loginSchema, body)
    if (!ok) {
      return jsonError('VALIDATION_ERROR', 'Validation failed', 400, errors)
    }

    const { user, token } = await login(data)

    const response = NextResponse.json(
      {
        success: true,
        data: { user, token },
        message: 'Login successful',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    )

    // Set httpOnly cookie — primary auth mechanism for browser clients.
    // SameSite=None; Secure is required for the cookie to be sent inside
    // iframes (e.g. v0 preview) and cross-site navigations.
    response.cookies.set(TOKEN_COOKIE_NAME, token, {
      httpOnly: true,
      secure:   true, // required for SameSite=None
      sameSite: 'none',
      path:     '/',
      maxAge:   60 * 60 * 24, // 24 hours
    })

    return response
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[login]', err)
    return jsonError('SERVER_ERROR', 'An unexpected error occurred', 500)
  }
}
