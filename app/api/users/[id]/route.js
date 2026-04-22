import { withAuth } from '@/lib/withAuth'
import { canDeregister, deleteUser } from '@/lib/services/userService'
import { jsonSuccess, jsonError, jsonFromAppError } from '@/lib/response'
import { isAppError } from '@/lib/errors'
import { ROLES } from '@/lib/constants'

/**
 * DELETE /api/users/:id
 *
 * Deregisters (soft-deletes) a user account.
 * A user may only deregister themselves. An admin may deregister any user.
 * Deregistration is blocked if the user has an active auction (BR-03) or
 * is currently the highest bidder on any active auction (BR-04).
 *
 * @param {Request} req   - Request object with req.user populated by withAuth.
 * @param {object}  ctx   - Next.js route context containing params.
 * @param {object}  ctx.params
 * @param {string}  ctx.params.id - UUID of the user to deregister.
 * @returns {Response} 200 on success, 403 if blocked, 401 if unauthenticated.
 */
export const DELETE = withAuth(async (req, ctx) => {
  try {
    const { id } = await ctx.params

    // Authorisation: user can only deregister themselves; admins can do any.
    const isSelf = req.user.sub === id
    const isAdmin = req.user.role === ROLES.ADMIN
    if (!isSelf && !isAdmin) {
      return jsonError('FORBIDDEN', 'You may only deregister your own account', 403)
    }

    // Business rule checks (BR-03, BR-04).
    const { allowed, reason } = await canDeregister(id)
    if (!allowed) {
      return jsonError('FORBIDDEN', reason, 403)
    }

    await deleteUser(id)

    return jsonSuccess(null, 'Account deregistered successfully')
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[deregister]', err)
    return jsonError('SERVER_ERROR', 'An unexpected error occurred', 500)
  }
})
