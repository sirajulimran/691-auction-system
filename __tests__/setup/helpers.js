/**
 * Shared test fixture helpers for feature tests.
 *
 * Provides factory functions for creating users, auctions, and bids
 * directly via the service layer (bypasses HTTP) so feature tests can
 * set up their own database state quickly and repeatably.
 *
 * All helpers use the test database (TEST_DATABASE_URL is injected by
 * vitest.config.js in sandbox mode).
 */

import { createUser, deleteUser } from '../../lib/services/userService.js'
import { createAuction, updateAuctionStatus } from '../../lib/services/auctionService.js'
import { hashPassword } from '../../lib/hash.js'
import { signToken } from '../../lib/token.js'
import { ROLES, AUCTION_STATUS } from '../../lib/constants.js'
import { sql } from '../../lib/db.js'

/** Counter to ensure unique emails per test run. */
let seq = 0

/**
 * Creates a test user and returns both the user record and a signed JWT.
 *
 * @param {object} [overrides] - Optional field overrides.
 * @param {'user'|'admin'} [overrides.role='user'] - Role for the user.
 * @param {string} [overrides.name] - Name override.
 * @param {string} [overrides.email] - Email override.
 * @returns {Promise<{user: object, token: string}>}
 */
export async function createTestUser(overrides = {}) {
  seq++
  const role = overrides.role ?? ROLES.USER
  const name = overrides.name ?? `Test User ${seq}`
  const email = overrides.email ?? `testuser${seq}_${Date.now()}@test.invalid`
  const plainPassword = 'Test@123456'
  const passwordHash = await hashPassword(plainPassword)

  const user = await createUser({ email, passwordHash, name, role })
  const token = signToken({ sub: user.id, email: user.email, role: user.role, name: user.name })

  return { user, token, plainPassword }
}

/**
 * Creates a test admin user with a signed JWT.
 *
 * @returns {Promise<{user: object, token: string}>}
 */
export async function createTestAdmin() {
  return createTestUser({ role: ROLES.ADMIN })
}

/**
 * Creates a test auction owned by the given user.
 *
 * @param {string} createdBy - UUID of the user creating the auction.
 * @param {object} [overrides] - Optional field overrides.
 * @returns {Promise<object>} The created auction row.
 */
export async function createTestAuction(createdBy, overrides = {}) {
  return createAuction({
    title:         overrides.title         ?? 'Test Auction Item',
    description:   overrides.description   ?? 'A test auction created by helpers.',
    startingPrice: overrides.startingPrice ?? overrides.startPrice ?? 100,
    createdBy,
  })
}

/**
 * Creates a test auction that is already CLOSED (for testing bid-on-closed).
 *
 * @param {string} createdBy - UUID of the user creating the auction.
 * @returns {Promise<object>} The closed auction row.
 */
export async function createClosedAuction(createdBy) {
  const auction = await createTestAuction(createdBy)
  await updateAuctionStatus(auction.id, AUCTION_STATUS.CLOSED)
  return { ...auction, status: AUCTION_STATUS.CLOSED }
}

/**
 * Creates a test auction that expired 10 minutes ago (for cron tests).
 *
 * @param {string} createdBy - UUID of the user creating the auction.
 * @returns {Promise<object>} The expired auction row (status still ACTIVE).
 */
export async function createExpiredAuction(createdBy) {
  const rows = await sql`
    INSERT INTO auctions (title, description, starting_price, current_price, created_by, close_at, status)
    VALUES (
      'Expired Auction',
      'This auction closed 10 minutes ago.',
      50,
      50,
      ${createdBy},
      NOW() - INTERVAL '10 minutes',
      'ACTIVE'
    )
    RETURNING *
  `
  return rows[0]
}

/**
 * Cleans up test users by email pattern to avoid test pollution.
 * Call in afterEach/afterAll as needed.
 *
 * @param {string} emailPattern - SQL LIKE pattern, e.g. '%@test.invalid'.
 */
export async function cleanupTestUsers(emailPattern = '%@test.invalid') {
  await sql`
    DELETE FROM admin_audit_log WHERE admin_id IN (
      SELECT id FROM users WHERE email LIKE ${emailPattern}
    )
  `
  await sql`
    DELETE FROM email_log WHERE user_id IN (
      SELECT id FROM users WHERE email LIKE ${emailPattern}
    )
  `
  await sql`
    DELETE FROM bids WHERE bidder_id IN (
      SELECT id FROM users WHERE email LIKE ${emailPattern}
    )
  `
  await sql`
    DELETE FROM auctions WHERE created_by IN (
      SELECT id FROM users WHERE email LIKE ${emailPattern}
    )
  `
  await sql`DELETE FROM users WHERE email LIKE ${emailPattern}`
}
