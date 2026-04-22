import { extractTokenFromRequest, verifyToken } from './token.js'
import { jsonFromAppError } from './response.js'
import { AppError, ERROR_CODES } from './errors.js'

/**
 * Higher-order function that wraps a Next.js App Router route handler
 * with JWT authentication enforcement.
 *
 * Extracts the JWT from the Authorization Bearer header or the httpOnly
 * cookie, verifies it, and attaches the decoded payload to `req.user`
 * before calling the wrapped handler. Rejects unauthenticated or
 * tampered/expired tokens with a structured 401 response.
 *
 * @param {Function} handler - The Next.js route handler to protect.
 *   Receives (req, ctx) where req.user is the decoded JWT payload.
 * @returns {Function} A new handler function with auth enforcement applied.
 *
 * @example
 * export const GET = withAuth(async (req) => {
 *   const userId = req.user.sub
 *   // ...
 * })
 */
export function withAuth(handler) {
  return async function authGuard(req, ctx) {
    try {
      const token = extractTokenFromRequest(req)

      if (!token) {
        throw new AppError(
          'Authentication required.',
          ERROR_CODES.AUTH_MISSING,
          401
        )
      }

      // verifyToken throws AppError(AUTH_EXPIRED) or AppError(AUTH_INVALID)
      // on any verification failure — both are caught below.
      const payload = verifyToken(token)

      // Attach decoded payload to the request object so handlers can read
      // req.user.sub, req.user.role, req.user.email, req.user.name.
      req.user = payload

      return handler(req, ctx)
    } catch (err) {
      return jsonFromAppError(err)
    }
  }
}
