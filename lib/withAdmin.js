import { withAuth } from './withAuth.js'
import { jsonError } from './response.js'
import { ERROR_CODES } from './errors.js'
import { ROLES } from './constants.js'

/**
 * Higher-order function that wraps a Next.js route handler with both
 * JWT authentication AND admin role enforcement.
 *
 * Internally delegates to {@link withAuth} for token verification, then
 * checks that the decoded `req.user.role` equals `ROLES.ADMIN`. Any
 * authenticated non-admin receives a 403 Forbidden response.
 *
 * @param {Function} handler - The route handler to protect.
 *   Receives (req, ctx) where req.user is the decoded JWT payload.
 * @returns {Function} A new handler function with auth + admin guard applied.
 *
 * @example
 * export const GET = withAdmin(async (req) => {
 *   // req.user.role is guaranteed to be 'admin' here
 * })
 */
export function withAdmin(handler) {
  // Wrap the admin check inside withAuth so token verification
  // always happens first — a missing/invalid token gets 401,
  // a valid non-admin token gets 403.
  return withAuth(async function adminGuard(req, ctx) {
    if (req.user.role !== ROLES.ADMIN) {
      return jsonError(
        'Admin access required. You do not have permission to access this resource.',
        ERROR_CODES.FORBIDDEN,
        403
      )
    }

    return handler(req, ctx)
  })
}
