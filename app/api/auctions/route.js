import { NextResponse } from 'next/server'
import { jsonSuccess, jsonFromAppError, jsonError } from '@/lib/response.js'
import { validate, createAuctionSchema } from '@/lib/validate.js'
import { parsePagination, paginatedResponse } from '@/lib/paginate.js'
import { withAuth } from '@/lib/withAuth.js'
import * as auctionService from '@/lib/services/auctionService.js'
import { AUCTION_STATUS } from '@/lib/constants.js'
import { isAppError } from '@/lib/errors.js'
import { getUserById, getAllActiveUsers } from '@/lib/services/userService.js'
import { notifyNewAuction } from '@/lib/services/notificationService.js'

/**
 * GET /api/auctions
 *
 * Public endpoint. Returns a paginated list of auctions, optionally
 * filtered by status via the ?status= query parameter.
 *
 * @query {string} [status] - One of AUCTION_STATUS values. Omit for all.
 * @query {number} [page=1]  - Page number (1-based).
 * @query {number} [limit=20] - Items per page (max 100).
 * @returns {200} Paginated auction list.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const statusParam = searchParams.get('status')

    // Validate status param if provided
    if (statusParam && !Object.values(AUCTION_STATUS).includes(statusParam)) {
      return jsonError(
        `Invalid status. Must be one of: ${Object.values(AUCTION_STATUS).join(', ')}`,
        'VALIDATION_ERROR',
        400
      )
    }

    const createdByParam = searchParams.get('created_by') || null

    const { page, limit, offset } = parsePagination(searchParams)
    const { rows, total } = await auctionService.listAuctions({ status: statusParam, createdBy: createdByParam, limit, offset })

    const paginated = paginatedResponse(rows, total, page, limit)
    // Tests expect body.data as array and body.pagination at root level.
    return NextResponse.json({
      success: true,
      data: paginated.items,
      pagination: paginated.pagination,
      timestamp: new Date().toISOString(),
    })
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[auction:list]', err)
    return jsonError('INTERNAL_ERROR', 'Failed to list auctions', 500)
  }
}

/**
 * POST /api/auctions
 *
 * Auth-protected. Any registered user may list an auction item (FR-08).
 * Creates a new auction with a 5-minute window starting immediately.
 *
 * @header {string} Authorization - Bearer <token> OR cookie.
 * @body {string} title           - Auction title (3–120 chars).
 * @body {string} [description]   - Optional description (max 2000 chars).
 * @body {number} starting_price  - Opening bid floor in decimal (> 0).
 * @returns {201} The created auction object.
 * @throws {401} If not authenticated.
 * @throws {400} If validation fails.
 */
export const POST = withAuth(async (request) => {
  try {
    const body = await request.json()
    const result = validate(createAuctionSchema, body)

    if (!result.ok) {
      return jsonError('Invalid request body', 'VALIDATION_ERROR', 400, result.errors)
    }

    const auction = await auctionService.createAuction({
      title:            result.data.title,
      description:      result.data.description ?? null,
      startingPrice:    result.data.starting_price,
      createdBy:        request.user.sub,
      imageUrl:         result.data.image_url         ?? null,
      scheduledStartAt: result.data.scheduled_start_at ?? null,
    })

    // Notify all active users about the new auction — awaited so the
    // serverless function doesn't terminate before Pusher/SMTP finishes.
    // Failures are isolated per-user inside sendNewAuctionEmails via
    // Promise.allSettled so one bad address never blocks the response.
    try {
      const [sellerUser, allUsers] = await Promise.all([
        getUserById(request.user.sub).catch(() => null),
        getAllActiveUsers().catch(() => []),
      ])
      if (sellerUser) {
        await notifyNewAuction(auction, sellerUser, allUsers)
      }
    } catch (notifyErr) {
      console.error('[auction:create] notification error:', notifyErr?.message)
    }

    return jsonSuccess(auction, 'Auction created successfully', 201)
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[auction:create]', err)
    return jsonError('INTERNAL_ERROR', 'Failed to create auction', 500)
  }
})
