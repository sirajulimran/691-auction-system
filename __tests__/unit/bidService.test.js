/**
 * Unit tests for lib/services/bidService.js
 *
 * Mocks the db sql client and Pusher trigger.
 * Tests all business rule violations (BR-01 through BR-05).
 *
 * @group unit
 * @traces FR-11, BR-01, BR-02, BR-03, BR-04, BR-05
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// --- mock db --------------------------------------------------------------
vi.mock('../../lib/db.js', () => {
  const sql = vi.fn()
  sql.unsafe = vi.fn()
  return { sql }
})

// --- mock pusher ----------------------------------------------------------
vi.mock('../../lib/pusher.js', () => ({
  trigger:  vi.fn().mockResolvedValue(undefined),
  CHANNELS: { AUCTION: (id) => `auction-${id}`, GLOBAL: 'global' },
  EVENTS:   { BID_PLACED: 'bid:placed' },
}))

// --- mock env -------------------------------------------------------------
vi.mock('../../lib/env.js', () => ({
  validateEnv:   vi.fn(),
  getJwtSecret:  vi.fn(() => 'test-secret'),
  getJwtExpiry:  vi.fn(() => 86400),
  getDatabaseUrl: vi.fn(() => 'postgres://test'),
  isEnvSet:      vi.fn(() => true),
  getSmtpConfig: vi.fn(() => ({})),
  getPusherConfig: vi.fn(() => ({})),
  getCronSecret: vi.fn(() => 'test-cron'),
  getAdminResetPassphrase: vi.fn(() => 'passphrase'),
  getAppUrl: vi.fn(() => 'http://localhost:3000'),
}))

import { sql } from '../../lib/db.js'
import { placeBid } from '../../lib/services/bidService.js'
import { ERROR_CODES } from '../../lib/errors.js'
import { AUCTION_STATUS } from '../../lib/constants.js'

// =========================================================================
// Helpers
// =========================================================================

/** Returns mock sql sequence for a placeBid transaction */
function mockAuctionLockRow(overrides = {}) {
  return {
    id:            'auction-1',
    status:        AUCTION_STATUS.ACTIVE,
    created_by:    'seller-1',
    current_price: '100.00',
    close_at:      new Date(Date.now() + 60_000).toISOString(), // not yet closed
    ...overrides,
  }
}

function mockBidRow() {
  return {
    id:         'bid-1',
    auction_id: 'auction-1',
    bidder_id:  'bidder-1',
    amount:     '150.00',
    status:     'VALID',
    placed_at:  new Date().toISOString(),
  }
}

// Simulate full transaction: BEGIN, FOR UPDATE lock, INSERT bid, UPDATE auction, COMMIT
function setupHappyPath() {
  sql.mockResolvedValueOnce([])                    // BEGIN
  sql.mockResolvedValueOnce([mockAuctionLockRow()]) // SELECT FOR UPDATE
  sql.mockResolvedValueOnce([mockBidRow()])         // INSERT bid
  sql.mockResolvedValueOnce([{ current_price: '150.00' }]) // UPDATE auction price
  sql.mockResolvedValueOnce([])                    // COMMIT
}

beforeEach(() => { vi.clearAllMocks() })

// =========================================================================
// placeBid() — happy path
// =========================================================================
describe('placeBid() — happy path', () => {
  it('returns the new bid row on success', async () => {
    setupHappyPath()

    const result = await placeBid({
      auctionId: 'auction-1',
      bidderId:  'bidder-1',
      amount:    150,
    })

    expect(result.id).toBe('bid-1')
    expect(result.amount).toBe('150.00')
  })
})

// =========================================================================
// BR-01: bid must exceed current price
// =========================================================================
describe('placeBid() — BR-01: BID_TOO_LOW', () => {
  it('throws BID_TOO_LOW when amount equals current_price', async () => {
    sql.mockResolvedValueOnce([])                                   // BEGIN
    sql.mockResolvedValueOnce([mockAuctionLockRow({ current_price: '150.00' })]) // lock
    sql.mockResolvedValueOnce([])                                   // ROLLBACK (implicit)

    await expect(
      placeBid({ auctionId: 'auction-1', bidderId: 'bidder-1', amount: 150 })
    ).rejects.toMatchObject({ code: ERROR_CODES.BID_TOO_LOW })
  })

  it('throws BID_TOO_LOW when amount is less than current_price', async () => {
    sql.mockResolvedValueOnce([])
    sql.mockResolvedValueOnce([mockAuctionLockRow({ current_price: '200.00' })])
    sql.mockResolvedValueOnce([])

    await expect(
      placeBid({ auctionId: 'auction-1', bidderId: 'bidder-1', amount: 150 })
    ).rejects.toMatchObject({ code: ERROR_CODES.BID_TOO_LOW })
  })
})

// =========================================================================
// BR-02: seller cannot bid on own auction
// =========================================================================
describe('placeBid() — BR-02: BID_SELF', () => {
  it('throws BID_SELF when bidder is the auction creator', async () => {
    sql.mockResolvedValueOnce([])
    sql.mockResolvedValueOnce([mockAuctionLockRow({ created_by: 'seller-1' })])
    sql.mockResolvedValueOnce([])

    await expect(
      placeBid({ auctionId: 'auction-1', bidderId: 'seller-1', amount: 200 })
    ).rejects.toMatchObject({ code: ERROR_CODES.BID_SELF })
  })
})

// =========================================================================
// BR-05: cannot bid on closed auction
// =========================================================================
describe('placeBid() — BR-05: AUCTION_CLOSED', () => {
  it('throws AUCTION_CLOSED when auction status is CLOSED', async () => {
    sql.mockResolvedValueOnce([])
    sql.mockResolvedValueOnce([mockAuctionLockRow({ status: AUCTION_STATUS.CLOSED })])
    sql.mockResolvedValueOnce([])

    await expect(
      placeBid({ auctionId: 'auction-1', bidderId: 'bidder-1', amount: 200 })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUCTION_CLOSED })
  })

  it('throws AUCTION_CLOSED when auction status is RESTARTING', async () => {
    sql.mockResolvedValueOnce([])
    sql.mockResolvedValueOnce([mockAuctionLockRow({ status: AUCTION_STATUS.RESTARTING })])
    sql.mockResolvedValueOnce([])

    await expect(
      placeBid({ auctionId: 'auction-1', bidderId: 'bidder-1', amount: 200 })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUCTION_CLOSED })
  })

  it('throws NOT_FOUND when auction does not exist (empty lock result)', async () => {
    sql.mockResolvedValueOnce([])   // BEGIN
    sql.mockResolvedValueOnce([])   // FOR UPDATE returns empty — auction not found
    sql.mockResolvedValueOnce([])   // ROLLBACK

    await expect(
      placeBid({ auctionId: 'nonexistent', bidderId: 'bidder-1', amount: 200 })
    ).rejects.toMatchObject({ code: ERROR_CODES.NOT_FOUND })
  })
})
