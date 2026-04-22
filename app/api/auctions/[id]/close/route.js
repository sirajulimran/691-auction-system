import { withAuth }            from '../../../../../lib/withAuth.js'
import { jsonSuccess, jsonError } from '../../../../../lib/response.js'
import { getWinningBid }         from '../../../../../lib/services/bidService.js'
import { getUserById, getAllActiveUsers } from '../../../../../lib/services/userService.js'
import { setAuctionWinner, restartAuction } from '../../../../../lib/services/auctionService.js'
import { notifyAuctionClosed, notifyAuctionRestarted } from '../../../../../lib/services/notificationService.js'
import { trigger }               from '../../../../../lib/pusher.js'
import { CHANNELS, EVENTS }      from '../../../../../lib/constants.js'
import { sql }                   from '../../../../../lib/db.js'
import { ERROR_CODES }           from '../../../../../lib/errors.js'

/**
 * POST /api/auctions/:id/close
 *
 * Client-side early close trigger. Called by the auction detail page the
 * moment its countdown reaches zero so users see the result immediately
 * instead of waiting up to 59 seconds for the next Vercel cron invocation.
 *
 * Race-condition safety (FR-34):
 *   FOR UPDATE SKIP LOCKED ensures only ONE caller processes the auction.
 *   Every concurrent caller gets zero rows → returns 409 immediately.
 *
 * @returns {Response}
 *   200 { result: 'closed'|'restarted' } — this caller processed the auction
 *   409 { code: 'ALREADY_PROCESSING' }   — another process holds the lock
 *   404                                   — auction not found or not eligible
 */
export const POST = withAuth(async (request, { params }) => {
  const { id } = await params

  // ── 1. Acquire row lock ─────────────────────────────────────────────────
  const lockRows = await sql`
    SELECT id, title, status, close_at, created_by, image_url
    FROM   auctions
    WHERE  id        = ${id}
      AND  status    = 'ACTIVE'
      AND  close_at <= NOW()
    FOR UPDATE SKIP LOCKED
  `

  if (lockRows.length === 0) {
    const checkRows = await sql`SELECT id, status, close_at FROM auctions WHERE id = ${id}`
    if (checkRows.length === 0) {
      return jsonError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
    }
    const a = checkRows[0]
    if (a.status !== 'ACTIVE' || new Date(a.close_at) > new Date()) {
      return jsonError('Auction is not eligible for closing.', 'NOT_ELIGIBLE', 409)
    }
    return jsonError('Auction is already being processed by another request.', 'ALREADY_PROCESSING', 409)
  }

  const auction = lockRows[0]

  // ── 2. Determine outcome ─────────────────────────────────────────────────
  try {
    const winningBid = await getWinningBid(auction.id)

    if (winningBid) {
      // Winner path
      await setAuctionWinner(auction.id, winningBid.bidder_id, Number(winningBid.amount))

      await Promise.all([
        trigger(CHANNELS.AUCTION(auction.id), EVENTS.AUCTION_CLOSED, {
          auctionId:  auction.id,
          winnerId:   winningBid.bidder_id,
          finalPrice: Number(winningBid.amount),
          closedAt:   new Date().toISOString(),
        }).catch((err) => console.error('[close] Pusher auction trigger failed:', err?.message)),
        trigger(CHANNELS.GLOBAL, EVENTS.AUCTION_CLOSED, {
          auctionId:  auction.id,
          finalPrice: Number(winningBid.amount),
        }).catch((err) => console.error('[close] Pusher global trigger failed:', err?.message)),
      ])

      // In-app + email notifications (winner + everyone else)
      try {
        const [winnerUser, allUsers] = await Promise.all([
          getUserById(winningBid.bidder_id).catch(() => null),
          getAllActiveUsers().catch(() => []),
        ])
        if (winnerUser) {
          await notifyAuctionClosed(auction, winnerUser, Number(winningBid.amount), allUsers)
        }
      } catch (notifyErr) {
        console.error('[close] closed notification error:', notifyErr?.message)
      }

      return jsonSuccess(
        { result: 'closed', auctionId: auction.id, finalPrice: Number(winningBid.amount) },
        'Auction closed.'
      )

    } else {
      // No-bid path: restart
      const restarted = await restartAuction(auction.id)

      await Promise.all([
        trigger(CHANNELS.AUCTION(auction.id), EVENTS.AUCTION_RESTARTED, {
          auctionId:  auction.id,
          newCloseAt: restarted.close_at,
        }).catch((err) => console.error('[close] Pusher restarted trigger failed:', err?.message)),
        trigger(CHANNELS.GLOBAL, EVENTS.AUCTION_RESTARTED, {
          auctionId:  auction.id,
          newCloseAt: restarted.close_at,
        }).catch((err) => console.error('[close] Pusher global restarted trigger failed:', err?.message)),
      ])

      // In-app + email notifications for restart
      try {
        const allUsers = await getAllActiveUsers().catch(() => [])
        await notifyAuctionRestarted(restarted, allUsers)
      } catch (notifyErr) {
        console.error('[close] restart notification error:', notifyErr?.message)
      }

      return jsonSuccess(
        { result: 'restarted', auctionId: auction.id, newCloseAt: restarted.close_at },
        'Auction restarted.'
      )
    }

  } catch (err) {
    console.error('[close] processing error for auction', auction.id, ':', err?.message)
    return jsonError('Failed to process auction.', ERROR_CODES.INTERNAL, 500)
  }
})
