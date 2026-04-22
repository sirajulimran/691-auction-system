import { sql } from '../db.js'
import { AppError, ERROR_CODES } from '../errors.js'
import { ROLES, AUCTION_STATUS } from '../constants.js'
import { sanitizeFields } from '../sanitize.js'

/**
 * Creates a new user record in the database.
 *
 * @param {object} params
 * @param {string} params.email        - The user's email address (must be unique).
 * @param {string} params.passwordHash - The bcrypt hash of the user's password.
 * @param {string} params.name         - The user's display name.
 * @param {string} [params.role]       - The user's role. Defaults to 'user'.
 * @returns {Promise<object>} The newly created user row (password_hash excluded).
 * @throws {AppError} DUPLICATE_EMAIL (409) if the email already exists.
 */
export async function createUser({ email, passwordHash, name, role = ROLES.USER }) {
  const clean = sanitizeFields({ email, name }, ['email', 'name'])
  try {
    const rows = await sql`
      INSERT INTO users (email, password_hash, name, role)
      VALUES (${clean.email}, ${passwordHash}, ${clean.name}, ${role})
      RETURNING id, email, name, role, is_active, created_at, updated_at
    `
    return rows[0]
  } catch (err) {
    // Postgres unique_violation code
    if (err.code === '23505') {
      throw new AppError('Email address is already registered.', ERROR_CODES.DUPLICATE_EMAIL, 409)
    }
    throw err
  }
}

/**
 * Retrieves a user by email address, INCLUDING the password_hash.
 * Intended for internal auth use only — never return this to the client.
 *
 * @param {string} email - The user's email address.
 * @returns {Promise<object|null>} Full user row including password_hash, or null if not found.
 */
export async function getUserByEmail(email) {
  const rows = await sql`
    SELECT id, email, password_hash, name, role, is_active, created_at, updated_at
    FROM users
    WHERE email = ${email}
      AND is_active = true
  `
  return rows[0] ?? null
}

/**
 * Retrieves a user by ID, excluding the password_hash.
 *
 * @param {string} id - The user's UUID.
 * @returns {Promise<object>} The user row without password_hash.
 * @throws {AppError} NOT_FOUND (404) if no active user with that ID exists.
 */
export async function getUserById(id) {
  const rows = await sql`
    SELECT id, email, name, role, is_active, created_at, updated_at
    FROM users
    WHERE id = ${id}
      AND is_active = true
  `
  if (!rows[0]) {
    throw new AppError('User not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Updates allowed fields on a user record.
 *
 * @param {string} id     - The user's UUID.
 * @param {object} fields - Object with any of: { name, email }.
 * @returns {Promise<object>} The updated user row (password_hash excluded).
 * @throws {AppError} NOT_FOUND (404) if the user does not exist or is inactive.
 */
export async function updateUser(id, fields) {
  const { name, email } = fields
  const rows = await sql`
    UPDATE users
    SET
      name       = COALESCE(${name ?? null}, name),
      email      = COALESCE(${email ?? null}, email),
      updated_at = NOW()
    WHERE id = ${id}
      AND is_active = true
    RETURNING id, email, name, role, is_active, created_at, updated_at
  `
  if (!rows[0]) {
    throw new AppError('User not found.', ERROR_CODES.NOT_FOUND, 404)
  }
  return rows[0]
}

/**
 * Returns a paginated list of all active users.
 *
 * @param {object} params
 * @param {number} params.page  - Page number (1-based).
 * @param {number} params.limit - Number of results per page.
 * @returns {Promise<{rows: object[], total: number}>} Users and total count.
 */
/**
 * Returns ALL active users with no pagination — used for bulk email sends.
 * Selects only the columns needed by mailService to keep the payload small.
 *
 * @returns {Promise<object[]>} Array of { id, email, name } rows.
 */
export async function getAllActiveUsers() {
  const rows = await sql`
    SELECT id, email, name
    FROM   users
    WHERE  is_active = true
    ORDER  BY created_at ASC
  `
  return rows
}

export async function listUsers({ page = 1, limit = 20 }) {
  const offset = (page - 1) * limit

  const [rows, countRows] = await Promise.all([
    sql`
      SELECT id, email, name, role, is_active, created_at, updated_at
      FROM users
      WHERE is_active = true
      ORDER BY created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `,
    sql`SELECT COUNT(*)::int AS total FROM users WHERE is_active = true`,
  ])

  return { rows, total: countRows[0].total }
}

/**
 * Checks whether a user is eligible to deregister.
 * A user cannot deregister if they are:
 *   (a) the creator of any ACTIVE auction (BR-03), or
 *   (b) the current highest bidder in any ACTIVE auction (BR-04).
 *
 * @param {string} userId - The UUID of the user to check.
 * @returns {Promise<{allowed: boolean, reason: string|null}>}
 */
export async function canDeregister(userId) {
  // BR-03: user is an active seller
  const activeSellerRows = await sql`
    SELECT id FROM auctions
    WHERE created_by = ${userId}
      AND status = ${AUCTION_STATUS.ACTIVE}
    LIMIT 1
  `
  if (activeSellerRows.length > 0) {
    return {
      allowed: false,
      reason: 'You have one or more active auctions. Close or cancel them before deregistering.',
    }
  }

  // BR-04: user is the current highest bidder in an active auction
  const activeHighBidderRows = await sql`
    SELECT b.id
    FROM bids b
    JOIN auctions a ON a.id = b.auction_id
    WHERE b.bidder_id = ${userId}
      AND a.status = ${AUCTION_STATUS.ACTIVE}
      AND b.amount = a.current_price
    LIMIT 1
  `
  if (activeHighBidderRows.length > 0) {
    return {
      allowed: false,
      reason: 'You are the current highest bidder in an active auction. You cannot deregister until the auction closes.',
    }
  }

  return { allowed: true, reason: null }
}

/**
 * Soft-deletes a user by setting is_active = false.
 * Calls canDeregister() first — throws AppError(FORBIDDEN) if not eligible.
 *
 * @param {string} userId - The UUID of the user to delete.
 * @returns {Promise<void>}
 * @throws {AppError} FORBIDDEN (403) if the user is an active seller or highest bidder.
 * @throws {AppError} NOT_FOUND (404) if the user does not exist or is already inactive.
 */
export async function deleteUser(userId) {
  const { allowed, reason } = await canDeregister(userId)
  if (!allowed) {
    throw new AppError(reason, ERROR_CODES.FORBIDDEN, 403)
  }

  const rows = await sql`
    UPDATE users
    SET is_active = false, updated_at = NOW()
    WHERE id = ${userId}
      AND is_active = true
    RETURNING id
  `
  if (!rows[0]) {
    throw new AppError('User not found.', ERROR_CODES.NOT_FOUND, 404)
  }
}
