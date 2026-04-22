import { register } from '@/lib/services/authService'
import { validate, registerSchema } from '@/lib/validate'
import { jsonSuccess, jsonError, jsonFromAppError } from '@/lib/response'
import { isAppError } from '@/lib/errors'
import { authLimiter } from '@/lib/rateLimit'

/**
 * POST /api/auth/register
 *
 * Registers a new user account.
 *
 * @param {Request} req - Incoming request with JSON body.
 * @returns {Response} 201 with user object on success, 400/409 on failure.
 */
export async function POST(req) {
  try {
    authLimiter.check(req)
    const body = await req.json()

    const { ok, data, errors } = validate(registerSchema, body)
    if (!ok) {
      return jsonError('VALIDATION_ERROR', 'Validation failed', 400, errors)
    }

    const user = await register(data)

    return jsonSuccess({ user }, 'Account created successfully', 201)
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[register]', err)
    return jsonError('SERVER_ERROR', 'An unexpected error occurred', 500)
  }
}
