import { jsonError } from './response.js'
import { ERROR_CODES } from './errors.js'
import { getCronSecret } from './env.js'

/**
 * Constant-time string comparison to prevent timing-based side-channel attacks.
 *
 * A naive `a === b` check short-circuits on the first differing character,
 * leaking information about how many characters matched. This implementation
 * always iterates the full length of both strings.
 *
 * @param {string} a - First string.
 * @param {string} b - Second string.
 * @returns {boolean} True if both strings are identical.
 */
function timingSafeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  if (a.length !== b.length) {
    // Still iterate to avoid timing differences based on length.
    // XOR every character of `a` against itself so the loop takes time.
    let diff = 0
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ a.charCodeAt(i)
    return false
  }

  let diff = 0
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return diff === 0
}

/**
 * Higher-order function that wraps a Next.js route handler with Vercel
 * Cron authentication enforcement.
 *
 * Vercel Cron jobs send the CRON_SECRET value as an `Authorization: Bearer`
 * header — NOT as `x-cron-secret`. This guard checks the Bearer token first,
 * then falls back to `x-cron-secret` for manual curl calls. Uses constant-time
 * comparison to prevent timing-based secret discovery.
 *
 * @param {Function} handler - The cron route handler to protect.
 * @returns {Function} A new handler function with cron secret enforcement.
 *
 * @example
 * export const GET = withCron(async (req) => {
 *   // Only reachable by Vercel Cron with correct secret
 * })
 */
export function withCron(handler) {
  return async function cronGuard(req, ctx) {
    const expected = getCronSecret()

    // Vercel Cron sends the secret as: Authorization: Bearer <CRON_SECRET>
    // NOT as x-cron-secret. Accept both so manual curl calls still work.
    const authHeader = req.headers.get('authorization') ?? ''
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
    const legacyHeader = req.headers.get('x-cron-secret') ?? ''

    const incoming = bearerToken || legacyHeader

    if (!timingSafeEqual(incoming, expected)) {
      return jsonError(
        'Unauthorized. Invalid or missing cron secret.',
        ERROR_CODES.AUTH_REQUIRED,
        401
      )
    }

    return handler(req, ctx)
  }
}
