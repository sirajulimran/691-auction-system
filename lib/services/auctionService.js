import { sql } from '../db.js'
import { AppError, ERROR_CODES } from '../errors.js'
import { AUCTION_STATUS, AUCTION_DURATION_SECONDS } from '../constants.js'
import { sanitizeFields } from '../sanitize.js'

/**
 * Creates a new auction. If scheduledStartAt is provided and is in the future,
 * the auction is created with status=SCHEDULED and no close_at yet — the cron
 * will activate it when the start time arrives. Otherwise it goes live immediately
 * with status=ACTIVE and a 5-minute close window.
 *
 * @param {object}      params
 * @param {string}      params.title              - Auction title.
 * @param {string}      params.description        - Auction description.
 * @param {number}      params.startingPrice      - Starting/reserve price (must be > 0).
 * @param {string}      params.createdBy          - UUID of the user creating the auction.
 * @param {string|null} [params.imageUrl]         - Public Vercel Blob URL of the item image.
 * @param {string|null} [params.scheduledStartAt] - ISO timestamp for a future start; null = start now.
 * @returns {Promise<object>} The newly created auction row.
 */
export async function createAuction({ title, description, startingPrice, createdBy, imageUrl = null, scheduledStartAt = null }) {
  const clean = sanitizeFields({ title, description }, ['title', 'description'])

  // Determine whether the auction should be scheduled or immediately active.
  const isScheduled = scheduledStartAt && new Date(scheduledStartAt) > new Date()
  const status      = isScheduled ? AUCTION_STATUS.SCHEDULED : AUCTION_STATUS.ACTIVE

  // Compute close_at as a plain JS ISO string — nested sql`` tagged templates
  // inside another sql`` are serialised as objects by the Neon driver and
  // PostgreSQL rejects them as invalid timestamp syntax.
  //
  // For SCHEDULED auctions the column is NOT NULL so we store a placeholder:
  // scheduled_start_at + AUCTION_DURATION_SECONDS.  The cron overwrites this
  // with the real NOW() + 5min at activation time, so users never see it.
  const closeAt = isScheduled
    ? new Date(new Date(scheduledStartAt).getTime() + AUCTION_DURATION_SECONDS * 1_000).toISOString()
    : new Date(Date.now() + AUCTION_DURATION_SECONDS * 1_000).toISOString()

  const rows = await sql`
    INSERT INTO auctions (
      title, description, starting_price, current_price,
      created_by, status, close_at,
      image_url, scheduled_start_at
    )
    VALUES (
      ${clean.title},
      ${clean.description},
      ${startingPrice},
      ${startingPrice},
      ${createdBy},
      ${status},
      ${closeAt},
      ${imageUrl},
      ${scheduledStartAt ? new Date(scheduledStartAt).toISOString() : null}
    )
    RETURNING *
  `
  return rows[0]
}

/**
 * Retrieves a single auction by its UUID.
 *
 * @param {string} id - The auction UUID.
 * @returns {Promise<object>} The auction row.
 * @throws {AppError} NOT_FOUND (404) if no auction with that ID exists.
 */
export async function getAuctionById(id) {
  const rows = await sql`
    SELECT a.*,
           u.name  AS creator_name,
           w.name  AS winner_name
    FROM   auctions a
    LEFT JOIN users u ON u.id = a.created_by
    LEFT JOIN users w ON w.id = a.winner_id
    WHERE  a.id = ${id}
  `
  if (!rows[0]) {
    throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Returns a paginated list of auctions, optionally filtered by status.
 *
 * @param {object} params
 * @param {string|null} [params.status] - Optional status filter (ACTIVE|CLOSED|RESTARTING).
 * @param {number}      [params.page]   - Page number (1-based).
 * @param {number}      [params.limit]  - Results per page.
 * @returns {Promise<{rows: object[], total: number}>}
 */
export async function listAuctions({ status = null, createdBy = null, page = 1, limit = 20, offset = null }) {
  if (offset === null) offset = (page - 1) * limit

  // Build the WHERE clause dynamically from the optional filters.
  // Using tagged-template sql`` conditionally to keep parameterisation safe.
  const [rows, countRows] = await Promise.all([
    (status && createdBy)
      ? sql`
          SELECT a.*,
                 u.name AS creator_name,
                 COUNT(b.id)::int AS bid_count
          FROM   auctions a
          LEFT JOIN users u ON u.id = a.created_by
          LEFT JOIN bids  b ON b.auction_id = a.id
          WHERE  a.status = ${status} AND a.created_by = ${createdBy}
          GROUP BY a.id, u.name
          ORDER BY a.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : status
      ? sql`
          SELECT a.*,
                 u.name AS creator_name,
                 COUNT(b.id)::int AS bid_count
          FROM   auctions a
          LEFT JOIN users u ON u.id = a.created_by
          LEFT JOIN bids  b ON b.auction_id = a.id
          WHERE  a.status = ${status}
          GROUP BY a.id, u.name
          ORDER BY a.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : createdBy
      ? sql`
          SELECT a.*,
                 u.name AS creator_name,
                 COUNT(b.id)::int AS bid_count
          FROM   auctions a
          LEFT JOIN users u ON u.id = a.created_by
          LEFT JOIN bids  b ON b.auction_id = a.id
          WHERE  a.created_by = ${createdBy}
          GROUP BY a.id, u.name
          ORDER BY a.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : sql`
          SELECT a.*,
                 u.name AS creator_name,
                 COUNT(b.id)::int AS bid_count
          FROM   auctions a
          LEFT JOIN users u ON u.id = a.created_by
          LEFT JOIN bids  b ON b.auction_id = a.id
          GROUP BY a.id, u.name
          ORDER BY a.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `,
    (status && createdBy)
      ? sql`SELECT COUNT(*)::int AS total FROM auctions WHERE status = ${status} AND created_by = ${createdBy}`
      : status
      ? sql`SELECT COUNT(*)::int AS total FROM auctions WHERE status = ${status}`
      : createdBy
      ? sql`SELECT COUNT(*)::int AS total FROM auctions WHERE created_by = ${createdBy}`
      : sql`SELECT COUNT(*)::int AS total FROM auctions`,
  ])

  return { rows, total: countRows[0].total }
}

/**
 * Fetches all ACTIVE auctions whose close_at timestamp has passed.
 * Uses FOR UPDATE SKIP LOCKED to prevent multiple cron instances from
 * processing the same auction simultaneously — core ACID guarantee.
 *
 * Must be called inside a transaction that is committed after processing.
 *
 * @returns {Promise<object[]>} Array of auction rows ready for closing.
 */
export async function getActiveAuctionsToClose() {
  const rows = await sql`
    SELECT * FROM auctions
    WHERE status = ${AUCTION_STATUS.ACTIVE}
      AND close_at <= NOW()
    FOR UPDATE SKIP LOCKED
  `
  return rows
}

/**
 * Updates the status of an auction and any optional extra fields atomically.
 *
 * @param {string} id     - The auction UUID.
 * @param {string} status - The new status value.
 * @param {object} [extra]               - Optional fields to also update.
 * @param {string} [extra.winnerId]      - UUID of the winning bidder.
 * @param {number} [extra.currentPrice]  - Updated current price.
 * @returns {Promise<object>} The updated auction row.
 * @throws {AppError} NOT_FOUND (404) if the auction does not exist.
 */
export async function updateAuctionStatus(id, status, extra = {}) {
  const { winnerId = null, currentPrice = null } = extra

  const rows = await sql`
    UPDATE auctions
    SET
      status        = ${status},
      winner_id     = COALESCE(${winnerId}, winner_id),
      current_price = COALESCE(${currentPrice}, current_price),
      updated_at    = NOW()
    WHERE id = ${id}
    RETURNING *
  `
  if (!rows[0]) {
    throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Closes an auction by setting status=CLOSED, recording the winner,
 * and updating the final price to the winning bid amount.
 *
 * @param {string} id         - The auction UUID.
 * @param {string} winnerId   - UUID of the winning bidder.
 * @param {number} finalPrice - The winning bid amount.
 * @returns {Promise<object>} The updated auction row.
 */
export async function setAuctionWinner(id, winnerId, finalPrice) {
  const rows = await sql`
    UPDATE auctions
    SET
      status        = ${AUCTION_STATUS.CLOSED},
      winner_id     = ${winnerId},
      current_price = ${finalPrice},
      updated_at    = NOW()
    WHERE id = ${id}
    RETURNING *
  `
  if (!rows[0]) {
    throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Restarts an auction by setting a new close_at = NOW() + 5 minutes
 * and returning status to ACTIVE. This implements the indefinite restart
 * loop (FR-20, FR-21): no bid carry-over, clean new window.
 *
 * @param {string} id - The auction UUID.
 * @returns {Promise<object>} The restarted auction row.
 * @throws {AppError} NOT_FOUND (404) if the auction does not exist.
 */
export async function restartAuction(id) {
  const rows = await sql`
    UPDATE auctions
    SET
      status     = ${AUCTION_STATUS.ACTIVE},
      close_at   = NOW() + (${AUCTION_DURATION_SECONDS} * INTERVAL '1 second'),
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `
  if (!rows[0]) {
    throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Updates mutable fields of an auction (title, description).
 * Only the seller or an admin may call this — ownership check is in the route handler.
 *
 * @param {string} id     - The auction UUID.
 * @param {object} fields - Fields to update: { title?, description? }.
 * @returns {Promise<object>} The updated auction row.
 * @throws {AppError} NOT_FOUND (404) if the auction does not exist.
 */
export async function updateAuction(id, fields) {
  const { title, description } = sanitizeFields(fields, ['title', 'description'])
  const rows = await sql`
    UPDATE auctions
    SET
      title       = COALESCE(${title ?? null}, title),
      description = COALESCE(${description ?? null}, description),
      updated_at  = NOW()
    WHERE id = ${id}
    RETURNING *
  `
  if (!rows[0]) {
    throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Deletes an auction permanently.
 * Only callable if the auction has no bids — checked by the route handler
 * via getWinningBid() before calling this function.
 *
 * @param {string} id - The auction UUID.
 * @returns {Promise<void>}
 * @throws {AppError} NOT_FOUND (404) if the auction does not exist.
 */
export async function deleteAuction(id) {
  const rows = await sql`
    DELETE FROM auctions
    WHERE id = ${id}
    RETURNING id
  `
  if (!rows[0]) {
    throw new AppError('Auction not found.', ERROR_CODES.NOT_FOUND, 404)
  }
}

/**
 * Finds all SCHEDULED auctions whose scheduled_start_at has passed
 * and activates them: sets status=ACTIVE, sets close_at = NOW() + 5 min.
 * Called by the cron job on every tick.
 *
 * Uses FOR UPDATE SKIP LOCKED so concurrent cron/client calls never
 * double-activate the same auction.
 *
 * @returns {Promise<object[]>} Array of newly activated auction rows.
 */
export async function activateScheduledAuctions() {
  const rows = await sql`
    UPDATE auctions
    SET
      status     = ${AUCTION_STATUS.ACTIVE},
      close_at   = NOW() + (${AUCTION_DURATION_SECONDS} * INTERVAL '1 second'),
      updated_at = NOW()
    WHERE id IN (
      SELECT id FROM auctions
      WHERE  status = ${AUCTION_STATUS.SCHEDULED}
        AND  scheduled_start_at <= NOW()
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *
  `
  return rows
}
