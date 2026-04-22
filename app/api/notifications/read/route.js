/**
 * POST /api/notifications/read
 *
 * Marks notifications as read.
 *
 * Body (JSON):
 *   { id: string }   — marks a single notification as read
 *   { all: true }    — marks ALL notifications for the user as read
 *
 * @access Private — JWT required.
 */

import { withAuth }     from '../../../../lib/withAuth.js'
import { jsonSuccess, jsonError, jsonFromAppError } from '../../../../lib/response.js'
import { ERROR_CODES, AppError } from '../../../../lib/errors.js'
import { markOneRead, markAllRead } from '../../../../lib/services/notificationService.js'

export const POST = withAuth(async (request) => {
  try {
    const body = await request.json().catch(() => ({}))

    if (body.all === true) {
      const count = await markAllRead(request.user.sub)
      return jsonSuccess({ markedRead: count }, `Marked ${count} notification(s) as read.`)
    }

    if (body.id) {
      const notification = await markOneRead(body.id, request.user.sub)
      if (!notification) {
        return jsonError('Notification not found.', ERROR_CODES.NOT_FOUND, 404)
      }
      return jsonSuccess({ notification }, 'Marked as read.')
    }

    return jsonError('Provide { id } or { all: true }.', ERROR_CODES.VALIDATION_FAILED, 400)
  } catch (err) {
    if (err instanceof AppError) return jsonFromAppError(err)
    console.error('[POST /api/notifications/read]', err?.message)
    return jsonFromAppError(new AppError('Failed to mark notifications.', 'INTERNAL_ERROR', 500))
  }
})
