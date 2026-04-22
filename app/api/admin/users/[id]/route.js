import { withAdmin }           from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonFromAppError } from '../../../../../lib/response.js'
import { sql }                   from '../../../../../lib/db.js'
import { AppError, ERROR_CODES } from '../../../../../lib/errors.js'
import { logAdminAction }        from '../../../../../lib/services/auditService.js'

/**
 * PATCH /api/admin/users/:id
 * Toggles or sets the is_active field for a user (admin only).
 *
 * Body: { is_active: boolean }
 */
export const PATCH = withAdmin(async (request, { params }) => {
  const { id } = await params
  const body = await request.json()

  if (typeof body.is_active !== 'boolean') {
    return jsonFromAppError(new AppError('is_active must be a boolean', ERROR_CODES.VALIDATION_ERROR, 400))
  }

  const rows = await sql`
    UPDATE users
    SET    is_active  = ${body.is_active},
           updated_at = NOW()
    WHERE  id = ${id}
    RETURNING id, name, email, role, is_active, updated_at
  `

  if (rows.length === 0) {
    return jsonFromAppError(new AppError('User not found', ERROR_CODES.NOT_FOUND, 404))
  }

  await logAdminAction({
    adminId: request.user.sub,
    action:  body.is_active ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    detail:  `user_id=${id}`,
    outcome: 'SUCCESS',
  })

  return jsonSuccess(rows[0])
})
