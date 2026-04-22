import { withAdmin } from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError } from '../../../../../lib/response.js'
import { getActiveAuctionsToClose, setAuctionWinner, restartAuction } from '../../../../../lib/services/auctionService.js'
import { getWinningBid } from '../../../../../lib/services/bidService.js'
import { getUserById, getAllActiveUsers } from '../../../../../lib/services/userService.js'
import { notifyAuctionClosed, notifyAuctionRestarted } from '../../../../../lib/services/notificationService.js'
import { trigger } from '../../../../../lib/pusher.js'
import { CHANNELS, EVENTS } from '../../../../../lib/constants.js'

/**
 * POST /api/admin/cron/run
 *
 * Admin-only manual trigger for the auction-close cron logic.
 * Identical to the Vercel cron handler but protected by admin JWT instead
 * of the cron secret — lets you test the full close/mail/Pusher flow
 * locally without deploying to Vercel.
 *
 * @access Admin only (withAdmin middleware).
 * @returns {200} Summary { processed, closed, restarted }.
 */
export const POST = withAdmin(async () => {
  let closed    = 0
  let restarted = 0
  const errors  = []

  try {
    const auctions = await getActiveAuctionsToClose()

    if (auctions.length === 0) {
      return jsonSuccess({ processed: 0, closed: 0, restarted: 0, message: 'No expired auctions to process.' })
    }

    for (const auction of auctions) {
      try {
        const winningBid = await getWinningBid(auction.id)

        if (winningBid) {
          await setAuctionWinner(auction.id, winningBid.bidder_id, Number(winningBid.amount))

          await trigger(CHANNELS.AUCTION(auction.id), EVENTS.AUCTION_CLOSED, {
            auctionId:  auction.id,
            winnerId:   winningBid.bidder_id,
            finalPrice: Number(winningBid.amount),
            closedAt:   new Date().toISOString(),
          }).catch(() => {})

          try {
            const [winnerUser, allUsers] = await Promise.all([
              getUserById(winningBid.bidder_id).catch(() => null),
              getAllActiveUsers().catch(() => []),
            ])
            if (winnerUser) {
              await notifyAuctionClosed(auction, winnerUser, Number(winningBid.amount), allUsers)
            }
          } catch (notifyErr) {
            console.error('[admin:cron] closed notification error:', notifyErr?.message)
          }

          closed++
        } else {
          const restartedAuction = await restartAuction(auction.id)

          await trigger(CHANNELS.AUCTION(auction.id), EVENTS.AUCTION_RESTARTED, {
            auctionId:  auction.id,
            newCloseAt: restartedAuction.close_at,
          }).catch(() => {})

          try {
            const allUsers = await getAllActiveUsers().catch(() => [])
            await notifyAuctionRestarted(restartedAuction, allUsers)
          } catch (notifyErr) {
            console.error('[admin:cron] restart notification error:', notifyErr?.message)
          }

          restarted++
        }
      } catch (auctionErr) {
        errors.push({ auctionId: auction.id, error: auctionErr?.message })
      }
    }
  } catch (fetchErr) {
    return jsonError('CRON_DB_ERROR', fetchErr?.message ?? 'Database error', 500)
  }

  return jsonSuccess({
    processed: closed + restarted,
    closed,
    restarted,
    ...(errors.length > 0 && { partialErrors: errors }),
  }, `Cron completed — ${closed} closed, ${restarted} restarted`)
})
