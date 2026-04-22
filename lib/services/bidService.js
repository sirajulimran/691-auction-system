import { sql } from '../db.js'
import { AppError, ERROR_CODES } from '../errors.js'
import { AUCTION_STATUS, BID_STATUS } from '../constants.js'
import { trigger, CHANNELS, EVENTS } from '../pusher.js'

/**
 * Places a bid on an auction within a SERIALIZABLE transaction.
 *
 * Business rules enforced (all from System Design §5 and §8):
 *   BR-01 — bid must be strictly greater than current_price
 *   BR-02 — auction must be ACTIVE and close_at in the future
 *   BR-05 — a user cannot bid on their own auction
 *
 * The SERIALIZABLE isolation level prevents two concurrent bids from both
 * reading the same current_price and both succeeding at equal amounts.
 *
 * @param {object} params
 * @param {string} params.auctionId - UUID of the auction to bid on.
 * @param {string} params.bidderId  - UUID of the bidding user.
 * @param {number} params.amount    - The bid amount (must be > current_price).
 * @returns {Promise<object>} The newly created bid row.
 * @throws {AppError} AUCTION_NOT_ACTIVE (400) if auction is not ACTIVE.
 * @throws {AppError} AUCTION_CLOSED (400) if auction close_at has passed.
 * @throws {AppError} BID_TOO_LOW (422) if amount <= current_price.
 * @throws {AppError} BID_SELF (422) if bidder is the auction creator.
 */
export async function placeBid({ auctionId, bidderId, amount }) {
  // Run inside a SERIALIZABLE transaction so concurrent bids are serialised
  // and we never accept two bids that both read the same current_price.
  await sql`BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE`

  try {
    // Lock the auction row for the duration of this transaction.
    const auctionRows = await sql`
      SELECT * FROM auctions
      WHERE id = ${auctionId}
      FOR UPDATE
    `
    const auction = auctionRows[0]

    if (!auction) {
      throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
    }

    // BR-02 / BR-05: auction must be in ACTIVE status.
    // CLOSED and RESTARTING both map to AUCTION_CLOSED per the test contract.
    if (auction.status !== AUCTION_STATUS.ACTIVE) {
      throw new AppError(
        'This auction is not accepting bids.',
        ERROR_CODES.AUCTION_CLOSED,
        422,
      )
    }

    // BR-02: close_at must be in the future
    if (new Date(auction.close_at) <= new Date()) {
      throw new AppError(
        'This auction has already closed.',
        ERROR_CODES.AUCTION_CLOSED,
        422,
      )
    }

    // BR-05: bidder cannot be the auction creator
    if (auction.created_by === bidderId) {
      throw new AppError(
        'You cannot bid on your own auction.',
        ERROR_CODES.BID_SELF,
        422,
      )
    }

    // BR-01: bid must be strictly greater than current price
    if (Number(amount) <= Number(auction.current_price)) {
      throw new AppError(
        `Bid must be greater than the current price of ${auction.current_price}.`,
        ERROR_CODES.BID_TOO_LOW,
        422,
        { currentPrice: auction.current_price, yourBid: amount },
      )
    }

    // Insert the new bid
    const bidRows = await sql`
      INSERT INTO bids (auction_id, bidder_id, amount, status)
      VALUES (${auctionId}, ${bidderId}, ${amount}, ${BID_STATUS.VALID})
      RETURNING *
    `

    // Update the auction's current price
    await sql`
      UPDATE auctions
      SET current_price = ${amount}, updated_at = NOW()
      WHERE id = ${auctionId}
    `

    await sql`COMMIT`

    const bid = bidRows[0]

    // Fetch the bidder's display name to include in the real-time event.
    // Clients show this directly in the live feed — without it the field is
    // undefined and the live row shows nothing for the bidder name.
    const bidderRows = await sql`SELECT name FROM users WHERE id = ${bidderId} LIMIT 1`
    const bidderName = bidderRows[0]?.name ?? 'Anonymous'

    // Await both Pusher triggers before returning — fire-and-forget does NOT
    // work in Vercel serverless because the Lambda is killed the moment the
    // HTTP response is sent, so any pending Promise is destroyed.
    // The DB transaction is already committed, so a Pusher failure here will
    // never roll back the bid — we just log it and continue.
    const pusherPayload = {
      auctionId,
      bidId:           bid.id,
      bidderId,
      bidderName,
      amount:          Number(amount),
      newCurrentPrice: Number(amount),
      placedAt:        bid.placed_at,
    }
    const pusherChannel = CHANNELS.AUCTION(auctionId)

    await Promise.all([
      trigger(pusherChannel, EVENTS.BID_PLACED, pusherPayload)
        .catch((err) => console.error('[bidService] Pusher auction trigger FAILED — channel:', pusherChannel, '| error:', err?.message)),
      trigger(CHANNELS.GLOBAL, EVENTS.BID_PLACED, { auctionId, newCurrentPrice: Number(amount) })
        .catch((err) => console.error('[bidService] Pusher global trigger FAILED:', err?.message)),
    ])

    return bid
  } catch (err) {
    await sql`ROLLBACK`
    throw err
  }
}

/**
 * Returns a paginated list of bids for an auction, ordered by placed_at DESC.
 *
 * @param {string} auctionId    - UUID of the auction.
 * @param {object} [params]
 * @param {number} [params.page]  - Page number (1-based). Default 1.
 * @param {number} [params.limit] - Results per page. Default 20.
 * @returns {Promise<{rows: object[], total: number}>}
 */
export async function getBidsByAuction(auctionId, { page = 1, limit = 20, offset = null } = {}) {
  if (offset === null) offset = (page - 1) * limit

  const [rows, countRows] = await Promise.all([
    sql`
      SELECT b.*, u.name AS bidder_name
      FROM bids b
      LEFT JOIN users u ON u.id = b.bidder_id
      WHERE b.auction_id = ${auctionId}
      ORDER BY b.placed_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `,
    sql`SELECT COUNT(*)::int AS total FROM bids WHERE auction_id = ${auctionId}`,
  ])

  return { rows, total: countRows[0].total }
}

/**
 * Returns the winning bid for an auction.
 * If a WINNER bid exists, that is returned. Otherwise the highest VALID bid
 * is returned (used by the cron to determine the winner at close time).
 *
 * @param {string} auctionId - UUID of the auction.
 * @returns {Promise<object|null>} The winning or highest bid row, or null if no bids exist.
 */
export async function getWinningBid(auctionId) {
  // First: check for an already-marked WINNER bid
  const winnerRows = await sql`
    SELECT b.*, u.name AS bidder_name
    FROM bids b
    LEFT JOIN users u ON u.id = b.bidder_id
    WHERE b.auction_id = ${auctionId}
      AND b.status = ${BID_STATUS.WINNER}
    LIMIT 1
  `
  if (winnerRows[0]) return winnerRows[0]

  // Fallback: highest VALID bid (cron close path)
  const highestRows = await sql`
    SELECT b.*, u.name AS bidder_name
    FROM bids b
    LEFT JOIN users u ON u.id = b.bidder_id
    WHERE b.auction_id = ${auctionId}
      AND b.status = ${BID_STATUS.VALID}
    ORDER BY b.amount DESC
    LIMIT 1
  `
  return highestRows[0] ?? null
}

/**
 * Returns a single bid by its UUID, with the bidder's name joined.
 *
 * @param {string} bidId - UUID of the bid to fetch.
 * @returns {Promise<object|null>} The bid row or null if not found.
 */
export async function getBidById(bidId) {
  const rows = await sql`
    SELECT b.*, u.name AS bidder_name
    FROM bids b
    LEFT JOIN users u ON u.id = b.bidder_id
    WHERE b.id = ${bidId}
    LIMIT 1
  `
  return rows[0] ?? null
}

/**
 * Marks a bid as the WINNER by updating its status column.
 *
 * @param {string} bidId - UUID of the bid to mark as winner.
 * @returns {Promise<object>} The updated bid row.
 * @throws {AppError} NOT_FOUND (404) if no bid with that ID exists.
 */
export async function markBidAsWinner(bidId) {
  const rows = await sql`
    UPDATE bids
    SET status = ${BID_STATUS.WINNER}
    WHERE id = ${bidId}
    RETURNING *
  `
  if (!rows[0]) {
    throw new AppError('Bid not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}
