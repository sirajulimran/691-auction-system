import { withAdmin }        from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError, jsonFromAppError } from '../../../../../lib/response.js'
import { ERROR_CODES }     from '../../../../../lib/errors.js'
import { AppError }        from '../../../../../lib/errors.js'
import {
  getAuctionById,
  updateAuctionStatus,
  deleteAuction,
}                          from '../../../../../lib/services/auctionService.js'
import { getBidsByAuction } from '../../../../../lib/services/bidService.js'
import { AUCTION_STATUS }  from '../../../../../lib/constants.js'

/**
 * PATCH /api/admin/auctions/[id]
 *
 * Force-cancel (close) an ACTIVE auction immediately — admin only.
 * Sets status to CLOSED without a winner. Useful for removing
 * fraudulent or mistaken listings that are currently live.
 *
 * @access Admin
 */
export const PATCH = withAdmin(async (_req, ctx) => {
  try {
    const { id } = await ctx.params
    if (!id) return jsonError('Auction ID is required.', ERROR_CODES.VALIDATION_FAILED, 400)

    const auction = await getAuctionById(id)
    if (auction.status === AUCTION_STATUS.CLOSED) {
      return jsonError('Auction is already closed.', ERROR_CODES.CONFLICT, 409)
    }

    const updated = await updateAuctionStatus(id, AUCTION_STATUS.CLOSED)
    return jsonSuccess(updated, 'Auction cancelled successfully.')
  } catch (err) {
    if (err instanceof AppError) return jsonFromAppError(err)
    console.error('[admin] PATCH /api/admin/auctions/[id] error:', err)
    return jsonError('Failed to cancel auction.', ERROR_CODES.INTERNAL_ERROR, 500)
  }
})

/**
 * DELETE /api/admin/auctions/[id]
 *
 * Permanently delete an auction — admin only.
 * Blocked if the auction has any bids to prevent data integrity issues.
 * Only auctions with 0 bids may be deleted.
 *
 * @access Admin
 */
export const DELETE = withAdmin(async (_req, ctx) => {
  try {
    const { id } = await ctx.params
    if (!id) return jsonError('Auction ID is required.', ERROR_CODES.VALIDATION_FAILED, 400)

    // Safety: refuse deletion if the auction already has bids
    const bidsResult = await getBidsByAuction(id, { page: 1, limit: 1 })
    if ((bidsResult?.total ?? 0) > 0) {
      return jsonError(
        'Cannot delete an auction that has bids. Cancel it instead.',
        ERROR_CODES.CONFLICT,
        409
      )
    }

    await deleteAuction(id)
    return jsonSuccess(null, 'Auction deleted successfully.')
  } catch (err) {
    if (err instanceof AppError) return jsonFromAppError(err)
    console.error('[admin] DELETE /api/admin/auctions/[id] error:', err)
    return jsonError('Failed to delete auction.', ERROR_CODES.INTERNAL_ERROR, 500)
  }
})
