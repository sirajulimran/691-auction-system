import { withAdmin }        from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError, jsonFromAppError } from '../../../../../lib/response.js'
import { ERROR_CODES, AppError } from '../../../../../lib/errors.js'
import {
  updateAuctionStatus,
  deleteAuction,
  getAuctionById,
}                          from '../../../../../lib/services/auctionService.js'
import { getBidsByAuction } from '../../../../../lib/services/bidService.js'
import { AUCTION_STATUS }  from '../../../../../lib/constants.js'

/**
 * POST /api/admin/auctions/bulk
 *
 * Bulk action on multiple auctions. Body:
 *   { action: 'cancel' | 'delete', ids: string[] }
 *
 * - cancel: force-sets status to CLOSED on ACTIVE auctions
 * - delete: removes auctions that have 0 bids; skips ones with bids
 *
 * Returns counts of succeeded/skipped/failed per id.
 *
 * @access Admin
 */
export const POST = withAdmin(async (req) => {
  try {
    const body = await req.json()
    const { action, ids } = body ?? {}

    if (!action || !Array.isArray(ids) || ids.length === 0) {
      return jsonError('action and ids[] are required.', ERROR_CODES.VALIDATION_FAILED, 400)
    }
    if (!['cancel', 'delete'].includes(action)) {
      return jsonError('action must be cancel or delete.', ERROR_CODES.VALIDATION_FAILED, 400)
    }
    if (ids.length > 100) {
      return jsonError('Maximum 100 ids per bulk request.', ERROR_CODES.VALIDATION_FAILED, 400)
    }

    const results = await Promise.allSettled(
      ids.map(async (id) => {
        if (action === 'cancel') {
          const auction = await getAuctionById(id)
          if (auction.status === AUCTION_STATUS.CLOSED) {
            return { id, status: 'skipped', reason: 'Already closed' }
          }
          await updateAuctionStatus(id, AUCTION_STATUS.CLOSED)
          return { id, status: 'ok' }
        }

        if (action === 'delete') {
          const bidsResult = await getBidsByAuction(id, { page: 1, limit: 1 })
          if ((bidsResult?.total ?? 0) > 0) {
            return { id, status: 'skipped', reason: 'Has bids' }
          }
          await deleteAuction(id)
          return { id, status: 'ok' }
        }
      })
    )

    const summary = { ok: 0, skipped: 0, failed: 0, details: [] }
    for (const r of results) {
      if (r.status === 'fulfilled') {
        const v = r.value
        summary[v.status === 'ok' ? 'ok' : 'skipped']++
        summary.details.push(v)
      } else {
        summary.failed++
        summary.details.push({ status: 'failed', reason: r.reason?.message })
      }
    }

    return jsonSuccess(summary, `Bulk ${action} complete — ${summary.ok} succeeded, ${summary.skipped} skipped, ${summary.failed} failed.`)
  } catch (err) {
    if (err instanceof AppError) return jsonFromAppError(err)
    console.error('[admin] POST /api/admin/auctions/bulk error:', err)
    return jsonError('Bulk action failed.', ERROR_CODES.INTERNAL_ERROR, 500)
  }
})
