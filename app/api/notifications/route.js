/**
 * GET /api/notifications
 *
 * Returns a paginated list of in-app notifications for the authenticated user,
 * newest first. Also includes the total unread count so the bell badge can be
 * updated without a second request.
 *
 * Query params:
 *   ?page=1&limit=20
 *
 * @access Private — JWT required.
 */

import { withAuth }     from '../../../lib/withAuth.js'
import { jsonSuccess, jsonFromAppError } from '../../../lib/response.js'
import { parsePagination } from '../../../lib/paginate.js'
import { listNotifications } from '../../../lib/services/notificationService.js'
import { AppError }     from '../../../lib/errors.js'

export const GET = withAuth(async (request) => {
  try {
    const { searchParams } = new URL(request.url)
    const { limit, offset, page } = parsePagination(searchParams)

    const { rows, total, unreadCount } = await listNotifications(request.user.sub, { limit, offset })

    return jsonSuccess(
      {
        notifications: rows,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
          hasNext: offset + limit < total,
          hasPrev: page > 1,
        },
        unreadCount,
      },
      null,
      200
    )
  } catch (err) {
    if (err instanceof AppError) return jsonFromAppError(err)
    console.error('[GET /api/notifications]', err?.message)
    return jsonFromAppError(new AppError('Failed to load notifications.', 'INTERNAL_ERROR', 500))
  }
})
