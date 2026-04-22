import { withAdmin }      from '../../../../lib/withAdmin.js'
import { jsonSuccess, jsonFromAppError } from '../../../../lib/response.js'
import { listUsers }      from '../../../../lib/services/userService.js'
import { parsePagination } from '../../../../lib/paginate.js'
import { sql }             from '../../../../lib/db.js'
import { AppError, ERROR_CODES } from '../../../../lib/errors.js'

/**
 * GET /api/admin/users
 * Returns a paginated list of all users (admin only).
 * Supports ?page= and ?limit= query params.
 *
 * PATCH /api/admin/users/:id is handled in /api/admin/users/[id]/route.js
 */
export const GET = withAdmin(async (request) => {
  const { searchParams } = new URL(request.url)
  const pagination = parsePagination(searchParams)

  const { rows, total } = await listUsers(pagination)

  return jsonSuccess({
    rows,
    pagination: {
      total,
      page:       pagination.page,
      limit:      pagination.limit,
      totalPages: Math.ceil(total / pagination.limit),
    },
  })
})
