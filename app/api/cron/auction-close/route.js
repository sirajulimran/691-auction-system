import { withCron } from '../../../../lib/withCron.js'
import { jsonSuccess, jsonError } from '../../../../lib/response.js'
import { getActiveAuctionsToClose, setAuctionWinner, restartAuction, activateScheduledAuctions } from '../../../../lib/services/auctionService.js'
import { getWinningBid } from '../../../../lib/services/bidService.js'
import { getUserById, getAllActiveUsers } from '../../../../lib/services/userService.js'
import { notifyAuctionClosed, notifyAuctionRestarted, notifyAuctionActivated } from '../../../../lib/services/notificationService.js'
import { trigger } from '../../../../lib/pusher.js'
import { CHANNELS, EVENTS } from '../../../../lib/constants.js'
import { sql } from '../../../../lib/db.js'

/**
 * GET /api/cron/auction-close
 *
 * Vercel Cron endpoint. Fires every minute (schedule: "* * * * *").
 * Protected by withCron() — requires x-cron-secret header.
 *
 * Algorithm (per FR-19, FR-20, FR-21, BR-06):
 *   1. Fetch all ACTIVE auctions where close_at <= NOW() using FOR UPDATE SKIP LOCKED.
 *   2. For each expired auction:
 *      a. Find the current winning bid (highest VALID or WINNER status bid).
 *      b. Winner found  → setAuctionWinner(), trigger auction:closed, queue emails.
 *      c. No bids found → restartAuction() (clean 5-min window), trigger auction:restarted.
 *   3. Return summary { processed, closed, restarted }.
 *
 * Error policy: a failure on one auction does NOT abort the others.
 * The entire handler is wrapped in try/catch and always returns 200 so
 * Vercel does not retry the cron invocation (which would cause duplicate closes).
 *
 * @returns {Response} 200 with summary payload.
 */
// Vercel Cron only supports GET — it cannot send POST requests.
// The manual trigger in backoffice goes through /api/admin/cron/run instead.
export const GET = withCron(async () => {
  let closed = 0
  let restarted = 0
  let activated = 0
  const errors = []

  // ── Step 1: activate any SCHEDULED auctions whose start time has arrived ──
  try {
    const activatedAuctions = await activateScheduledAuctions()
    activated = activatedAuctions.length

    if (activatedAuctions.length > 0) {
      const allUsers = await getAllActiveUsers().catch(() => [])

      for (const a of activatedAuctions) {
        // Real-time global feed update
        trigger(CHANNELS.GLOBAL, EVENTS.AUCTION_ACTIVATED, {
          auctionId: a.id,
          closeAt:   a.close_at,
        }).catch((err) => console.error('[cron] auction:activated Pusher failed:', err?.message))

        // In-app notifications (email intentionally omitted for activations — low noise)
        notifyAuctionActivated(a, allUsers).catch((err) =>
          console.error('[cron] activation notification error:', err?.message)
        )
      }
    }
  } catch (activateErr) {
    console.error('[cron] activateScheduledAuctions failed:', activateErr?.message)
  }

  // ── Step 2: close/restart expired ACTIVE auctions ─────────────────────────
  try {
    const auctions = await getActiveAuctionsToClose()

    for (const auction of auctions) {
      try {
        const winningBid = await getWinningBid(auction.id)

        if (winningBid) {
          // ── Winner path (FR-19, FR-21) ──────────────────────────────────
          await setAuctionWinner(auction.id, winningBid.bidder_id, Number(winningBid.amount))

          // Real-time: broadcast to the auction channel so all subscribers
          // update their UI immediately without polling.
          await trigger(CHANNELS.AUCTION(auction.id), EVENTS.AUCTION_CLOSED, {
            auctionId:   auction.id,
            winnerId:    winningBid.bidder_id,
            winnerBidId: winningBid.id,
            finalPrice:  Number(winningBid.amount),
            closedAt:    new Date().toISOString(),
          }).catch((err) => {
            console.error('[cron] auction:closed Pusher trigger failed:', err?.message)
          })

          // Also update the global channel so the auction list reflects CLOSED.
          await trigger(CHANNELS.GLOBAL, EVENTS.AUCTION_CLOSED, {
            auctionId:  auction.id,
            finalPrice: Number(winningBid.amount),
          }).catch((err) => {
            console.error('[cron] global auction:closed Pusher trigger failed:', err?.message)
          })

          // In-app + email notifications for winner and all other users.
          try {
            const [winnerUser, allUsers] = await Promise.all([
              getUserById(winningBid.bidder_id).catch(() => null),
              getAllActiveUsers().catch(() => []),
            ])
            if (winnerUser) {
              await notifyAuctionClosed(auction, winnerUser, Number(winningBid.amount), allUsers)
            }
          } catch (notifyErr) {
            console.error('[cron] auction closed notification error:', notifyErr?.message)
          }

          closed++
        } else {
          // ── No-bid path: restart indefinitely (FR-20, FR-21, BR-06) ────
          const restarted_auction = await restartAuction(auction.id)

          await trigger(CHANNELS.AUCTION(auction.id), EVENTS.AUCTION_RESTARTED, {
            auctionId: auction.id,
            newCloseAt: restarted_auction.close_at,
            cycleCount: (auction.restart_count ?? 0) + 1,
          }).catch((err) => {
            console.error('[cron] auction:restarted Pusher trigger failed:', err?.message)
          })

          await trigger(CHANNELS.GLOBAL, EVENTS.AUCTION_RESTARTED, {
            auctionId: auction.id,
            newCloseAt: restarted_auction.close_at,
          }).catch((err) => {
            console.error('[cron] global auction:restarted Pusher trigger failed:', err?.message)
          })

          // In-app + email notifications for auction restart.
          try {
            const allUsers = await getAllActiveUsers().catch(() => [])
            await notifyAuctionRestarted(restarted_auction, allUsers)
          } catch (notifyErr) {
            console.error('[cron] restart notification error:', notifyErr?.message)
          }

          restarted++
        }
      } catch (auctionErr) {
        // Isolate per-auction failures so one bad auction does not block others.
        console.error(
          `[cron] failed to process auction ${auction.id}:`,
          auctionErr?.message
        )
        errors.push({ auctionId: auction.id, error: auctionErr?.message })
      }
    }
  } catch (fetchErr) {
    // If the close/restart fetch fails entirely, still return 200 so Vercel
    // does not retry and cause thundering-herd lock contention.
    console.error('[cron] getActiveAuctionsToClose failed:', fetchErr?.message)
    return jsonError('CRON_DB_ERROR', fetchErr?.message ?? 'Database error in cron', 200)
  }

  return jsonSuccess({
    processed: closed + restarted + activated,
    closed,
    restarted,
    activated,
    ...(errors.length > 0 && { partialErrors: errors }),
  }, 'Cron completed')
})
