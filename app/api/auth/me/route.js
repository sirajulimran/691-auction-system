import { withAuth } from '@/lib/withAuth'
import { getMe } from '@/lib/services/authService'
import { jsonSuccess, jsonFromAppError } from '@/lib/response'
import { isAppError } from '@/lib/errors'

/**
 * GET /api/auth/me
 *
 * Returns the authenticated user's profile. Requires a valid JWT supplied
 * via Bearer header or httpOnly cookie.
 *
 * @param {Request} req - Request object with req.user populated by withAuth.
 * @returns {Response} 200 with user object, 401 if unauthenticated.
 */
export const GET = withAuth(async (req) => {
  try {
    const user = await getMe(req.user.sub)
    // Return user directly as body.data (not nested under body.data.user)
    return jsonSuccess(user, 'User profile retrieved')
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[me]', err)
    return jsonFromAppError({ code: 'SERVER_ERROR', message: 'An unexpected error occurred', statusCode: 500 })
  }
})
