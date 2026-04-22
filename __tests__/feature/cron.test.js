// @test-mode: write
/**
 * Feature tests — Vercel Cron endpoint.
 *
 * Tests the auction-close cron handler:
 *  - Auth guard (CRON_SECRET)
 *  - Auction with bids → CLOSED + winner set
 *  - Auction without bids → RESTARTED + new close_at ~5 min in future
 *  - Indefinite restart (FR-20, FR-21, BR-06)
 *
 * Traces: FR-19, FR-20, FR-21, BR-06
 */

import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { POST as cronHandler } from '../../app/api/cron/auction-close/route.js'
import {
  createTestUser,
  createExpiredAuction,
  cleanupTestUsers,
} from '../setup/helpers.js'
import { sql } from '../../lib/db.js'
import { AUCTION_STATUS } from '../../lib/constants.js'

// Mock mail sends so cron tests don't need SMTP
vi.mock('../../lib/services/mailService.js', () => ({
  sendWinnerEmail:    vi.fn().mockResolvedValue(undefined),
  sendLostEmail:      vi.fn().mockResolvedValue(undefined),
  sendRestartedEmails: vi.fn().mockResolvedValue(undefined),
}))

const CRON_SECRET = process.env.CRON_SECRET ?? 'test-cron-secret'

function makeCronRequest() {
  return new Request('http://localhost/api/cron/auction-close', {
    method: 'POST',
    headers: { 'x-cron-secret': CRON_SECRET },
  })
}

async function json(res) { return res.json() }

let seller, bidder

beforeAll(async () => {
  ;({ user: seller } = await createTestUser())
  ;({ user: bidder } = await createTestUser())
})

afterAll(async () => {
  await cleanupTestUsers('%@test.invalid')
})

describe('POST /api/cron/auction-close — auth guard', () => {
  it('returns 401 when x-cron-secret header is missing', async () => {
    const req = new Request('http://localhost/api/cron/auction-close', { method: 'POST' })
    const res = await cronHandler(req)
    expect(res.status).toBe(401)
  })

  it('returns 401 when x-cron-secret is wrong', async () => {
    const req = new Request('http://localhost/api/cron/auction-close', {
      method: 'POST',
      headers: { 'x-cron-secret': 'wrong-secret' },
    })
    const res = await cronHandler(req)
    expect(res.status).toBe(401)
  })
})

describe('POST /api/cron/auction-close — auction with bids (FR-19, FR-12)', () => {
  let expiredAuction

  beforeAll(async () => {
    expiredAuction = await createExpiredAuction(seller.id)

    // Place a valid bid directly in DB
    await sql`
      INSERT INTO bids (auction_id, bidder_id, amount, status)
      VALUES (${expiredAuction.id}, ${bidder.id}, 200, 'VALID')
    `
    await sql`
      UPDATE auctions SET current_price = 200 WHERE id = ${expiredAuction.id}
    `
  })

  it('closes the auction and sets winner when bids exist', async () => {
    const res = await cronHandler(makeCronRequest())
    const body = await json(res)

    expect(res.status).toBe(200)

    const rows = await sql`SELECT * FROM auctions WHERE id = ${expiredAuction.id}`
    const auction = rows[0]
    expect(auction.status).toBe(AUCTION_STATUS.CLOSED)
    expect(auction.winner_id).toBe(bidder.id)
  })
})

describe('POST /api/cron/auction-close — auction without bids (FR-20, FR-21, BR-06)', () => {
  let expiredNoBidAuction

  beforeAll(async () => {
    expiredNoBidAuction = await createExpiredAuction(seller.id)
    // No bids placed — auction will be restarted
  })

  it('restarts the auction when no bids exist and sets new close_at ~5 min in future', async () => {
    const res = await cronHandler(makeCronRequest())
    await json(res)

    expect(res.status).toBe(200)

    const rows = await sql`SELECT * FROM auctions WHERE id = ${expiredNoBidAuction.id}`
    const auction = rows[0]

    // Status must be ACTIVE (restarted)
    expect(auction.status).toBe(AUCTION_STATUS.ACTIVE)
    expect(auction.winner_id).toBeNull()

    // new close_at must be approximately 5 minutes from now
    const newCloseAt  = new Date(auction.close_at).getTime()
    const now         = Date.now()
    const diffSeconds = (newCloseAt - now) / 1000

    // Allow a ±30s window for test execution time
    expect(diffSeconds).toBeGreaterThan(270)   // at least 4.5 min
    expect(diffSeconds).toBeLessThan(330)       // at most 5.5 min
  })

  it('restarts again on second cron fire (indefinite — FR-21, BR-06)', async () => {
    // Make the auction expire again by back-dating close_at
    await sql`
      UPDATE auctions
      SET close_at = NOW() - INTERVAL '1 minute'
      WHERE id = ${expiredNoBidAuction.id}
    `

    const res = await cronHandler(makeCronRequest())
    await json(res)

    expect(res.status).toBe(200)

    const rows = await sql`SELECT * FROM auctions WHERE id = ${expiredNoBidAuction.id}`
    // Must still be ACTIVE — restarted again with no upper bound
    expect(rows[0].status).toBe(AUCTION_STATUS.ACTIVE)
  })
})
