import { jsonSuccess, jsonFromAppError, jsonError } from '@/lib/response.js'
import { validate, updateAuctionSchema } from '@/lib/validate.js'
import { withAuth } from '@/lib/withAuth.js'
import * as auctionService from '@/lib/services/auctionService.js'
import * as bidService from '@/lib/services/bidService.js'
import { ROLES } from '@/lib/constants.js'
import { isAppError, AppError, ERROR_CODES } from '@/lib/errors.js'

/**
 * GET /api/auctions/:id
 *
 * Public endpoint. Returns a single auction with its current price and
 * the current winning bid (if any).
 *
 * @param {string} params.id - Auction UUID.
 * @returns {200} Auction object including winning_bid field.
 * @throws {404} If auction not found.
 */
export async function GET(request, { params }) {
  try {
    const { id } = await params
    const auction = await auctionService.getAuctionById(id)

    if (!auction) {
      return jsonError('NOT_FOUND', 'Auction not found', 404)
    }

    // Attach the current winning/highest bid snapshot for the UI
    const winningBid = await bidService.getWinningBid(id)

    return jsonSuccess({ ...auction, winning_bid: winningBid ?? null })
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[auction:get]', err)
    return jsonError('INTERNAL_ERROR', 'Failed to get auction', 500)
  }
}

/**
 * PATCH /api/auctions/:id
 *
 * Auth-protected. Allowed only for the auction creator or an admin.
 * Only title and description may be updated (not price, status, or dates).
 *
 * @header {string} Authorization - Bearer <token> OR cookie.
 * @param  {string} params.id     - Auction UUID.
 * @body   {string} [title]       - New title.
 * @body   {string} [description] - New description.
 * @returns {200} Updated auction object.
 * @throws {401} If not authenticated.
 * @throws {403} If not the auction owner or admin.
 * @throws {404} If auction not found.
 */
export const PATCH = withAuth(async (request, { params }) => {
  try {
    const { id } = await params
    const auction = await auctionService.getAuctionById(id)

    if (!auction) {
      return jsonError('NOT_FOUND', 'Auction not found', 404)
    }

    // Ownership check: must be creator or admin
    if (request.user.sub !== auction.created_by && request.user.role !== ROLES.ADMIN) {
      throw new AppError(ERROR_CODES.FORBIDDEN, 'You do not own this auction', 403)
    }

    const body = await request.json()
    const result = validate(updateAuctionSchema, body)

    if (!result.ok) {
      return jsonError('VALIDATION_ERROR', 'Invalid request body', 400, result.errors)
    }

    const updated = await auctionService.updateAuction(id, result.data)
    return jsonSuccess(updated, 'Auction updated successfully')
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[auction:update]', err)
    return jsonError('INTERNAL_ERROR', 'Failed to update auction', 500)
  }
})

/**
 * DELETE /api/auctions/:id
 *
 * Auth-protected. Allowed only for the auction creator or an admin.
 * Deletion is rejected if the auction has any bids (BR-05).
 *
 * @header {string} Authorization - Bearer <token> OR cookie.
 * @param  {string} params.id     - Auction UUID.
 * @returns {204} No content on success.
 * @throws {401} If not authenticated.
 * @throws {403} If not the auction owner or admin.
 * @throws {404} If auction not found.
 * @throws {409} If auction has bids and cannot be deleted.
 */
export const DELETE = withAuth(async (request, { params }) => {
  try {
    const { id } = await params
    const auction = await auctionService.getAuctionById(id)

    if (!auction) {
      return jsonError('NOT_FOUND', 'Auction not found', 404)
    }

    // Ownership check: must be creator or admin
    if (request.user.sub !== auction.created_by && request.user.role !== ROLES.ADMIN) {
      throw new AppError(ERROR_CODES.FORBIDDEN, 'You do not own this auction', 403)
    }

    await auctionService.deleteAuction(id)
    return new Response(null, { status: 204 })
  } catch (err) {
    if (isAppError(err)) return jsonFromAppError(err)
    console.error('[auction:delete]', err)
    return jsonError('INTERNAL_ERROR', 'Failed to delete auction', 500)
  }
})
