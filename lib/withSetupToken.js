import { verifyToken } from './token.js'
import { AppError, ERROR_CODES } from './errors.js'
import { jsonFromAppError } from './response.js'

/**
 * Verifies the x-setup-token header as a setup JWT.
 *
 * The setup token is issued by POST /api/setup/verify-secret and has:
 *   { sub: 'setup', purpose: 'bootstrap' }
 *
 * Any route wrapped with withSetupToken is permanently disabled once
 * setup is complete — callers must check that themselves and return
 * 409 SETUP_ALREADY_COMPLETE before calling through.
 *
 * @param {Function} handler - Route handler to wrap.
 * @returns {Function} Wrapped handler that verifies setup token first.
 */
export function withSetupToken(handler) {
  return async function (request, context) {
    const token = request.headers.get('x-setup-token')

    if (!token) {
      return jsonFromAppError(
        new AppError('Setup token required.', ERROR_CODES.AUTH_REQUIRED, 401)
      )
    }

    let payload
    try {
      payload = verifyToken(token)
    } catch (err) {
      return jsonFromAppError(
        new AppError('Setup token invalid or expired.', ERROR_CODES.AUTH_INVALID, 401)
      )
    }

    if (payload.sub !== 'setup' || payload.purpose !== 'bootstrap') {
      return jsonFromAppError(
        new AppError('Setup token invalid — wrong purpose.', ERROR_CODES.AUTH_INVALID, 401)
      )
    }

    request.setupPayload = payload
    return handler(request, context)
  }
}
