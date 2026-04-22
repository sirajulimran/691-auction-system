import { NextResponse } from 'next/server'
import { withAuth } from '@/lib/withAuth'
import { validate, placeBidSchema } from '@/lib/validate'
import { jsonSuccess, jsonError, jsonFromAppError } from '@/lib/response'
import { parsePagination, paginatedResponse } from '@/lib/paginate'
import { isAppError } from '@/lib/errors'
import { getBidsByAuction, placeBid } from '@/lib/services/bidService'
import { getAuctionById } from '@/lib/services/auctionService'
import { bidLimiter } from '@/lib/rateLimit'
import { getUserById, getAllActiveUsers } from '@/lib/services/userService'
import { notifyNewBid } from '@/lib/services/notificationService.js'

/**
 * GET /api/auctions/:id/bids
 *
 * @description Public endpoint. Returns paginated bids for a given auction,
 * ordered by placed_at DESC (most recent first). No authentication required.
 *
 * @param {Request} request - Incoming Next.js request.
 * @param {{ params: { id: string } }} context - Route params.
 * @returns {NextResponse} 200 paginated bid list | 404 if auction not found.
 */
export async function GET(request, { params }) {
  try {
    const { id } = await params
    // Verify auction exists before returning bids
    const auction = await getAuctionById(id)
    if (!auction) {
      return jsonError('Auction not found', 'NOT_FOUND', 404)
    }

    const { searchParams } = new URL(request.url)
    const { page, limit, offset } = parsePagination(searchParams)

    const { rows, total } = await getBidsByAuction(id, { page, limit, offset })

    const paginated = paginatedResponse(rows, total, page, limit)
    return NextResponse.json({
      success: true,
      data: paginated.items,
      pagination: paginated.pagination,
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[bids:GET]', err)
    return jsonError('Failed to fetch bids', 'INTERNAL_ERROR', 500)
  }
}

/**
 * POST /api/auctions/:id/bids
 *
 * @description Auth-protected. Places a bid on the specified auction.
 * Delegates all business rule enforcement (BR-01 through BR-05) to
 * bidService.placeBid() which runs atomically inside a SERIALIZABLE
 * transaction with a FOR UPDATE lock on the auction row.
 *
 * @param {Request} request - Incoming Next.js request. Expects { amount: number }.
 * @param {{ params: { id: string } }} context - Route params.
 * @returns {NextResponse} 201 bid object | 400 validation error | 403/409 BR violations.
 */
export const POST = withAuth(async (request, { params }) => {
  try {
    bidLimiter.check(request)
    const { id } = await params
    const body = await request.json()

    const { ok, data, errors } = validate(placeBidSchema, body)
    if (!ok) {
      return jsonError('Validation failed', 'VALIDATION_ERROR', 400, { fields: errors })
    }

    const bid = await placeBid({
      auctionId: id,
      bidderId:  request.user.sub,
      amount:    data.amount,
    })

    // Notify ALL active users (in-app + email) — fire-and-forget.
    try {
      const [auction, bidderUser, allUsers, allBids] = await Promise.all([
        getAuctionById(id).catch(() => null),
        getUserById(request.user.sub).catch(() => null),
        getAllActiveUsers().catch(() => []),
        getBidsByAuction(id, { page: 1, limit: 1 }).catch(() => ({ total: 0 })),
      ])
      if (auction && bidderUser) {
        await notifyNewBid(auction, bidderUser, data.amount, allBids?.total ?? 0, allUsers)
      }
    } catch (notifyErr) {
      console.error('[bids:POST] notification error:', notifyErr?.message)
    }

    return jsonSuccess(bid, 'Bid placed successfully', 201)
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[bids:POST]', err)
    return jsonError('Failed to place bid', 'INTERNAL_ERROR', 500)
  }
})
