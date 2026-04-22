import { NextResponse } from 'next/server'
import { withAuth } from '../../../../lib/withAuth.js'
import { authorizeChannel } from '../../../../lib/pusher.js'
import { jsonError } from '../../../../lib/response.js'
import { ERROR_CODES } from '../../../../lib/errors.js'

/**
 * POST /api/pusher/auth
 *
 * Authenticates a client subscription to a Pusher private or presence channel.
 * Pusher sends socket_id and channel_name in the request body; we verify the
 * user is authenticated (via JWT) before issuing the auth signature.
 *
 * IMPORTANT: Pusher expects the raw auth object as the response body —
 * NOT wrapped in our standard { success, data, ... } envelope. Using
 * jsonSuccess() here causes Pusher to fail silently and never establish
 * the subscription.
 *
 * @access Private — JWT required.
 * @param {Request} request - Incoming Next.js route request.
 * @returns {Response} 200 with raw Pusher auth object, or 400/401 on failure.
 */
export const POST = withAuth(async (request) => {
  const body = await request.text()
  const params = new URLSearchParams(body)

  const socketId = params.get('socket_id')
  const channel  = params.get('channel_name')

  if (!socketId || !channel) {
    return jsonError('socket_id and channel_name are required.', ERROR_CODES.VALIDATION_FAILED, 400)
  }

  const auth = authorizeChannel(socketId, channel)
  // Return the raw Pusher auth object — Pusher JS client requires this exact shape.
  return NextResponse.json(auth)
})
