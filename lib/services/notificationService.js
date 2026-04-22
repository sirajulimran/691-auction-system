/**
 * @fileoverview Centralised notification service for AuctionCloud AS.
 *
 * This is the single module responsible for dispatching BOTH channels:
 *   1. In-app notifications — inserts a row into `notifications` table and
 *      fires a Pusher `notification:created` event on the user's private
 *      channel so the browser bell updates in real time without polling.
 *   2. Email notifications — delegates to the existing mailService helpers.
 *
 * Every caller (API routes, cron) should import from here rather than
 * calling mailService directly.  This ensures every notification is also
 * persisted to the DB and visible in the in-app notification centre.
 *
 * All public functions are fire-and-forget (they return a Promise but callers
 * should not await unless they explicitly want to block on mail delivery).
 *
 * Traces: FR-41, FR-42, FR-43, FR-44.
 */

import { sql }            from '../db.js'
import { trigger }        from '../pusher.js'
import { CHANNELS, EVENTS, NOTIFICATION_TYPE } from '../constants.js'
import {
  sendWinnerEmail,
  sendLoserEmails,
  sendRestartedEmails,
  sendNewAuctionEmails,
  sendNewBidEmails,
} from './mailService.js'

// ─── Core: create one in-app notification ────────────────────────────────────

/**
 * Inserts one notification row and pushes it to the user's private Pusher channel.
 *
 * @param {object}      opts
 * @param {string}      opts.userId     - Recipient user UUID.
 * @param {string}      opts.type       - NOTIFICATION_TYPE constant value.
 * @param {string}      opts.title      - Short notification heading (max ~80 chars).
 * @param {string}      opts.body       - Full notification body text.
 * @param {string|null} [opts.auctionId]  - Related auction UUID (nullable).
 * @param {object}      [opts.meta]       - Extra JSON payload (bidAmount, etc.).
 * @returns {Promise<object>} The inserted notification row.
 */
async function createNotification({ userId, type, title, body, auctionId = null, meta = {} }) {
  const rows = await sql`
    INSERT INTO notifications (user_id, type, title, body, auction_id, meta)
    VALUES (${userId}, ${type}, ${title}, ${body}, ${auctionId}, ${JSON.stringify(meta)})
    RETURNING *
  `
  const notification = rows[0]

  // Push real-time event on the user's private channel — non-blocking.
  trigger(CHANNELS.USER(userId), EVENTS.NOTIFICATION_CREATED, { notification }).catch((err) =>
    console.error('[notificationService] Pusher trigger failed for user', userId, err?.message)
  )

  return notification
}

/**
 * Fan-out helper — creates one notification per user in the list.
 * Runs all inserts in parallel via Promise.allSettled so a single failure
 * does not block the rest.
 *
 * @param {object[]}      users   - Array of { id, ... } user rows.
 * @param {object}        opts    - Same fields as createNotification minus userId.
 * @returns {Promise<PromiseSettledResult[]>}
 */
async function fanOut(users, opts) {
  return Promise.allSettled(
    (users || []).map((u) => createNotification({ ...opts, userId: u.id }))
  )
}

// ─── Public event helpers ─────────────────────────────────────────────────────

/**
 * Notifies all users (except the seller) that a new auction is live.
 * Sends in-app notification + email.
 *
 * @param {object}   auction    - Newly created auction row.
 * @param {object}   sellerUser - User who created the auction.
 * @param {object[]} allUsers   - All active users.
 */
export async function notifyNewAuction(auction, sellerUser, allUsers) {
  const appUrl     = process.env.NEXT_PUBLIC_APP_URL || ''
  const recipients = (allUsers || []).filter((u) => u.id !== sellerUser.id)

  await Promise.allSettled([
    // In-app
    fanOut(recipients, {
      type:      NOTIFICATION_TYPE.NEW_AUCTION,
      title:     'New auction listed',
      body:      `"${auction.title}" is now live. Starting price: $${Number(auction.starting_price).toFixed(2)}.`,
      auctionId: auction.id,
      meta:      { sellerName: sellerUser.name, startingPrice: Number(auction.starting_price) },
    }),
    // Email
    sendNewAuctionEmails(auction, sellerUser, allUsers),
  ])
}

/**
 * Notifies all users (except the bidder) that a new bid was placed.
 * Sends in-app notification + email.
 *
 * @param {object}   auction    - Auction row.
 * @param {object}   bidderUser - User who placed the bid.
 * @param {number}   bidAmount  - Amount of the bid.
 * @param {number}   bidCount   - Total bid count on this auction.
 * @param {object[]} allUsers   - All active users.
 */
export async function notifyNewBid(auction, bidderUser, bidAmount, bidCount, allUsers) {
  const recipients = (allUsers || []).filter((u) => u.id !== bidderUser.id)

  await Promise.allSettled([
    // In-app
    fanOut(recipients, {
      type:      NOTIFICATION_TYPE.NEW_BID,
      title:     `New bid on "${auction.title}"`,
      body:      `${bidderUser.name} placed a bid of $${Number(bidAmount).toFixed(2)}.`,
      auctionId: auction.id,
      meta:      { bidderName: bidderUser.name, bidAmount: Number(bidAmount), bidCount },
    }),
    // Email
    sendNewBidEmails(auction, bidderUser, bidAmount, bidCount, allUsers),
  ])
}

/**
 * Notifies the winner (AUCTION_WON) and all other users (AUCTION_LOST).
 * Sends in-app notifications + emails.
 *
 * @param {object}   auction       - Closed auction row.
 * @param {object}   winnerUser    - User who won.
 * @param {number}   winningAmount - Final winning bid amount.
 * @param {object[]} allUsers      - All active users.
 */
export async function notifyAuctionClosed(auction, winnerUser, winningAmount, allUsers) {
  const losers = (allUsers || []).filter((u) => u.id !== winnerUser.id)

  await Promise.allSettled([
    // In-app: winner
    createNotification({
      userId:    winnerUser.id,
      type:      NOTIFICATION_TYPE.AUCTION_WON,
      title:     'You won the auction!',
      body:      `Congratulations! You won "${auction.title}" with a bid of $${Number(winningAmount).toFixed(2)}.`,
      auctionId: auction.id,
      meta:      { winningAmount: Number(winningAmount) },
    }),
    // In-app: everyone else
    fanOut(losers, {
      type:      NOTIFICATION_TYPE.AUCTION_LOST,
      title:     `Auction ended: "${auction.title}"`,
      body:      `The auction closed. Winning bid: $${Number(winningAmount).toFixed(2)}.`,
      auctionId: auction.id,
      meta:      { winnerName: winnerUser.name, winningAmount: Number(winningAmount) },
    }),
    // Email: winner
    sendWinnerEmail(auction, winnerUser, Number(winningAmount)),
    // Email: everyone else
    sendLoserEmails(auction, winnerUser.id, Number(winningAmount), allUsers),
  ])
}

/**
 * Notifies ALL users that an auction was restarted with a new close time.
 * Sends in-app notifications + emails.
 *
 * @param {object}   auction  - Restarted auction row (with updated close_at).
 * @param {object[]} allUsers - All active users.
 */
export async function notifyAuctionRestarted(auction, allUsers) {
  const closeStr = auction.close_at
    ? new Date(auction.close_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
    : 'soon'

  await Promise.allSettled([
    // In-app
    fanOut(allUsers, {
      type:      NOTIFICATION_TYPE.AUCTION_RESTARTED,
      title:     `Auction extended: "${auction.title}"`,
      body:      `No bids were placed. The auction has been extended and closes at ${closeStr}.`,
      auctionId: auction.id,
      meta:      { newCloseAt: auction.close_at },
    }),
    // Email
    sendRestartedEmails(auction, allUsers),
  ])
}

/**
 * Notifies ALL users that a scheduled auction just went live.
 * In-app only — no email template for activation (low noise).
 *
 * @param {object}   auction  - Newly activated auction row.
 * @param {object[]} allUsers - All active users.
 */
export async function notifyAuctionActivated(auction, allUsers) {
  await fanOut(allUsers, {
    type:      NOTIFICATION_TYPE.AUCTION_ACTIVATED,
    title:     'Auction now live!',
    body:      `"${auction.title}" just opened for bidding. Starting price: $${Number(auction.starting_price).toFixed(2)}.`,
    auctionId: auction.id,
    meta:      { startingPrice: Number(auction.starting_price) },
  })
}

// ─── Read helpers (used by the notifications API route) ───────────────────────

/**
 * Returns a paginated list of notifications for a user, newest first.
 *
 * @param {string} userId
 * @param {object} opts
 * @param {number} opts.limit
 * @param {number} opts.offset
 * @returns {Promise<{ rows: object[], total: number, unreadCount: number }>}
 */
export async function listNotifications(userId, { limit = 20, offset = 0 } = {}) {
  const [rows, countRows, unreadRows] = await Promise.all([
    sql`
      SELECT * FROM notifications
      WHERE  user_id = ${userId}
      ORDER  BY created_at DESC
      LIMIT  ${limit} OFFSET ${offset}
    `,
    sql`SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = ${userId}`,
    sql`SELECT COUNT(*)::int AS cnt   FROM notifications WHERE user_id = ${userId} AND is_read = false`,
  ])

  return {
    rows,
    total:       countRows[0].total,
    unreadCount: unreadRows[0].cnt,
  }
}

/**
 * Returns the unread notification count for a user.
 *
 * @param {string} userId
 * @returns {Promise<number>}
 */
export async function getUnreadCount(userId) {
  const rows = await sql`
    SELECT COUNT(*)::int AS cnt FROM notifications
    WHERE user_id = ${userId} AND is_read = false
  `
  return rows[0].cnt
}

/**
 * Marks one specific notification as read.
 *
 * @param {string} notificationId
 * @param {string} userId          - Used to scope the update (security).
 * @returns {Promise<object|null>}
 */
export async function markOneRead(notificationId, userId) {
  const rows = await sql`
    UPDATE notifications
    SET    is_read = true
    WHERE  id      = ${notificationId}
      AND  user_id = ${userId}
    RETURNING *
  `
  return rows[0] ?? null
}

/**
 * Marks ALL notifications for a user as read.
 *
 * @param {string} userId
 * @returns {Promise<number>} Number of rows updated.
 */
export async function markAllRead(userId) {
  const rows = await sql`
    UPDATE notifications
    SET    is_read = true
    WHERE  user_id = ${userId}
      AND  is_read = false
    RETURNING id
  `
  return rows.length
}
