/**
 * @fileoverview Mail service for AuctionCloud AS.
 *
 * Responsibilities:
 *  1. Insert a PENDING row into email_log before attempting to send.
 *  2. Call sendMail() and update the row to SENT or FAILED.
 *  3. Expose convenience wrappers for each auction event (winner, lost, restarted).
 *  4. All public functions are fire-and-forget — callers do not await them so
 *     that a mail failure never blocks a bid placement or cron response.
 *
 * Traces: FR-22, FR-23, FR-24.
 */

import { sql } from '../db.js'
import { sendMail as _defaultSendMail } from '../mail.js'
import { auctionWinner, auctionLost, auctionRestarted, newAuction, newBid } from '../mailTemplates.js'

// ─── Core queue-and-send ────────────────────────────────────────────────────

/**
 * Inserts a PENDING email_log row, attempts to send, then updates status.
 * This function is the single path all mail flows through.
 *
 * The `_sendMailFn` parameter is a dependency-injection hook for tests.
 * Production callers omit it and get the real sendMail implementation.
 * Tests pass a vi.fn() directly — no module mocking required, no ESM
 * namespace property reassignment, no hoisting complexity.
 *
 * @param {object}      opts
 * @param {string|null} opts.userId      - UUID of the recipient user (nullable).
 * @param {string}      opts.template    - Template name e.g. 'WINNER', 'LOSER', 'RESTARTED'.
 * @param {string}      opts.recipient   - Recipient email address.
 * @param {string}      opts.subject     - Email subject.
 * @param {string}      opts.html        - HTML body.
 * @param {string}      opts.text        - Plain-text body.
 * @param {Function}    [opts._sendMailFn] - Injected sendMail for testing.
 * @returns {Promise<void>} Always resolves — never throws.
 */
async function queueAndSend({ userId, template, recipient, subject, html, text, _sendMailFn }) {
  const sendMail = _sendMailFn ?? _defaultSendMail
  let logId = null

  try {
    // 1. Insert PENDING row — template is NOT NULL in the schema.
    const logRows = await sql`
      INSERT INTO email_log (user_id, template, recipient, subject, status)
      VALUES (${userId ?? null}, ${template}, ${recipient}, ${subject}, 'PENDING')
      RETURNING id
    `
    logId = logRows[0]?.id

    // 2. Send — uses injected fn in tests, real sendMail in production.
    await sendMail({ to: recipient, subject, html, text })

    // 3. Update to SENT.
    if (logId) {
      await sql`
        UPDATE email_log
        SET status = 'SENT', sent_at = NOW()
        WHERE id = ${logId}
      `
    }
  } catch (err) {
    // Log the full error including code and stack so it's visible in Vercel logs.
    console.error('[mailService] send failed for', recipient,
      '| message:', err?.message,
      '| code:', err?.code,
      '| command:', err?.command,
      '| responseCode:', err?.responseCode,
      '| response:', err?.response,
    )

    // 4. Update to FAILED — increment attempts, store error message.
    if (logId) {
      try {
        await sql`
          UPDATE email_log
          SET status = 'FAILED',
              last_error = ${err?.message ?? 'Unknown error'},
              attempts = attempts + 1
          WHERE id = ${logId}
        `
      } catch (updateErr) {
        console.error('[mailService] failed to update email_log status:', updateErr?.message)
      }
    }
  }
}

// ─── Convenience wrappers ────────────────────────────────────────────────────

/**
 * Sends the winner notification email to the auction winner.
 * Fire-and-forget — the returned Promise is not intended to be awaited by callers.
 * Traces: FR-22.
 *
 * @param {object} auction              - Auction row from the database.
 * @param {string} auction.id           - Auction UUID.
 * @param {string} auction.title        - Auction title.
 * @param {object} winnerUser           - User row of the winner.
 * @param {string} winnerUser.id        - Winner user UUID.
 * @param {string} winnerUser.email     - Winner email address.
 * @param {string} winnerUser.name      - Winner display name.
 * @param {number} winningAmount        - The final winning bid amount.
 * @returns {Promise<void>}
 */
/**
 * Sends the WINNER template to the winning bidder only.
 * Traces: FR-22.
 */
export function sendWinnerEmail(auction, winnerUser, winningAmount, _sendMailFn) {
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const auctionUrl = `${appUrl}/auctions/${auction.id}`

  const { subject, html, text } = auctionWinner({
    auctionTitle:  auction.title,
    winnerName:    winnerUser.name,
    winningAmount,
    auctionUrl,
  })

  return queueAndSend({ userId: winnerUser.id, template: 'WINNER', recipient: winnerUser.email, subject, html, text, _sendMailFn })
}

/**
 * Sends the LOSER template to every active user except the winner.
 * Traces: FR-23.
 *
 * @param {object}   auction        - Auction row.
 * @param {string}   winnerId       - User ID of the winner (excluded).
 * @param {number}   winnerAmount   - Final winning bid amount.
 * @param {object[]} allUsers       - All active users (winner filtered out internally).
 * @returns {Promise<PromiseSettledResult[]>}
 */
export function sendLoserEmails(auction, winnerId, winnerAmount, allUsers, _sendMailFn) {
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const auctionUrl = `${appUrl}/auctions/${auction.id}`

  const { subject, html, text } = auctionLost({
    auctionTitle: auction.title,
    winnerAmount,
    auctionUrl,
  })

  const recipients = (allUsers || []).filter((u) => u.id !== winnerId)
  return Promise.allSettled(
    recipients.map((u) => queueAndSend({ userId: u.id, template: 'LOSER', recipient: u.email, subject, html, text, _sendMailFn }))
  )
}

/**
 * Sends the RESTARTED template to ALL active users.
 * Traces: FR-24.
 *
 * @param {object}   auction    - Auction row (with updated close_at after restart).
 * @param {object[]} allUsers   - All active users to notify.
 * @returns {Promise<PromiseSettledResult[]>}
 */
export function sendRestartedEmails(auction, allUsers, _sendMailFn) {
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const auctionUrl = `${appUrl}/auctions/${auction.id}`

  const { subject, html, text } = auctionRestarted({
    auctionTitle: auction.title,
    newCloseAt:   auction.close_at,
    auctionUrl,
  })

  return Promise.allSettled(
    (allUsers || []).map((u) => queueAndSend({ userId: u.id, template: 'RESTARTED', recipient: u.email, subject, html, text, _sendMailFn }))
  )
}

/**
 * Sends "new auction live" notification to all provided users.
 * Excludes the seller themselves from the list before sending.
 * Traces: FR-32.
 *
 * @param {object}   auction             - The newly created auction row.
 * @param {string}   auction.id          - Auction UUID.
 * @param {string}   auction.title       - Auction title.
 * @param {number}   auction.starting_price - Starting price.
 * @param {Date}     auction.close_at    - Close timestamp.
 * @param {object}   sellerUser          - The user who created the auction.
 * @param {object[]} allUsers            - All active users to notify (seller will be skipped).
 * @returns {Promise<void[]>}
 */
export function sendNewAuctionEmails(auction, sellerUser, allUsers, _sendMailFn) {
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const auctionUrl = `${appUrl}/auctions/${auction.id}`

  const { subject, html, text } = newAuction({
    auctionTitle:  auction.title,
    sellerName:    sellerUser.name,
    startingPrice: Number(auction.starting_price),
    closeAt:       auction.close_at,
    auctionUrl,
  })

  // Don't email the seller about their own auction.
  const recipients = (allUsers || []).filter((u) => u.id !== sellerUser.id)

  const sends = recipients.map((user) =>
    queueAndSend({ userId: user.id, template: 'NEW_AUCTION', recipient: user.email, subject, html, text, _sendMailFn })
  )

  return Promise.allSettled(sends)
}

/**
 * Sends "new bid placed" notification to ALL active users except the bidder.
 * Traces: FR-33.
 *
 * @param {object}   auction       - The auction row.
 * @param {object}   bidderUser    - The user who placed the bid (excluded from recipients).
 * @param {number}   bidAmount     - The bid amount.
 * @param {number}   bidCount      - Total bids on auction so far.
 * @param {object[]} allUsers      - All active users — bidder filtered out internally.
 * @returns {Promise<PromiseSettledResult[]>}
 */
export function sendNewBidEmails(auction, bidderUser, bidAmount, bidCount, allUsers, _sendMailFn) {
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const auctionUrl = `${appUrl}/auctions/${auction.id}`

  const { subject, html, text } = newBid({
    auctionTitle: auction.title,
    bidderName:   bidderUser.name,
    bidAmount:    Number(bidAmount),
    bidCount,
    closeAt:      auction.close_at,
    auctionUrl,
  })

  // Don't notify the bidder about their own bid.
  const recipients = (allUsers || []).filter((u) => u.id !== bidderUser.id)

  const sends = recipients.map((user) =>
    queueAndSend({ userId: user.id, template: 'NEW_BID', recipient: user.email, subject, html, text, _sendMailFn })
  )

  return Promise.allSettled(sends)
}


