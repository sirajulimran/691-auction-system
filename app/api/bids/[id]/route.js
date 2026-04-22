import { withAuth } from '@/lib/withAuth'
import { jsonSuccess, jsonError, jsonFromAppError } from '@/lib/response'
import { isAppError } from '@/lib/errors'
import { ROLES } from '@/lib/constants'
import { getBidById } from '@/lib/services/bidService'

/**
 * GET /api/bids/:id
 *
 * @description Auth-protected. Returns a single bid by ID.
 * Ownership rule: a bidder may only view their own bids.
 * Admins may view any bid.
 *
 * @param {Request} request - Incoming Next.js request. Must carry a valid JWT.
 * @param {{ params: { id: string } }} context - Route params.
 * @returns {NextResponse} 200 bid object | 403 if not owner or admin | 404 if not found.
 */
export const GET = withAuth(async (request, { params }) => {
  try {
    const { id } = await params
    const bid = await getBidById(id)

    if (!bid) {
      return jsonError('Bid not found', 'NOT_FOUND', 404)
    }

    // Ownership check: bidder can only view their own bids; admin can view any
    const isOwner = bid.bidder_id === request.user.sub
    const isAdmin = request.user.role === ROLES.ADMIN

    if (!isOwner && !isAdmin) {
      return jsonError('You do not have permission to view this bid', 'FORBIDDEN', 403)
    }

    return jsonSuccess(bid)
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[bids/id:GET]', err)
    return jsonError('Failed to fetch bid', 'INTERNAL_ERROR', 500)
  }
})
