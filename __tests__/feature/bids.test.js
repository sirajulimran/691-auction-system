// @test-mode: write
/**
 * Feature tests — Bid endpoints.
 *
 * Tests all business rules for bid placement (BR-01 through BR-05) against
 * the test database in Sandbox mode.
 *
 * Traces: FR-10, FR-11, FR-12, FR-13, FR-14, BR-01–BR-05
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { GET as listBids, POST as placeBid } from '../../app/api/auctions/[id]/bids/route.js'
import {
  createTestUser,
  createTestAuction,
  createClosedAuction,
  cleanupTestUsers,
} from '../setup/helpers.js'

function makeRequest(method, body, headers = {}, url = 'http://localhost') {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function json(res) { return res.json() }

let seller, sellerToken
let bidder, bidderToken
let activeAuction
let closedAuction

beforeAll(async () => {
  ;({ user: seller, token: sellerToken } = await createTestUser())
  ;({ user: bidder, token: bidderToken } = await createTestUser())

  activeAuction = await createTestAuction(seller.id, { startPrice: 100 })
  closedAuction = await createClosedAuction(seller.id)
})

afterAll(async () => {
  await cleanupTestUsers('%@test.invalid')
})

describe('POST /api/auctions/:id/bids', () => {
  it('places a valid bid and returns 201 (FR-10, FR-11)', async () => {
    const req = makeRequest('POST',
      { amount: 150 },
      { Authorization: `Bearer ${bidderToken}` },
    )
    req.user = bidder
    const res = await placeBid(req, { params: Promise.resolve({ id: activeAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(201)
    expect(body.success).toBe(true)
    expect(Number(body.data.amount)).toBe(150)
    expect(body.data.bidder_id).toBe(bidder.id)
    expect(body.data.status).toBe('VALID')
  })

  it('returns 422 BID_TOO_LOW when amount equals current price (BR-01)', async () => {
    // current_price is now 150 after the previous test
    const req = makeRequest('POST', { amount: 150 }, { Authorization: `Bearer ${bidderToken}` })
    req.user = bidder
    const res = await placeBid(req, { params: Promise.resolve({ id: activeAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(422)
    expect(body.code).toBe('BID_TOO_LOW')
  })

  it('returns 422 BID_TOO_LOW when amount is less than current price (BR-01)', async () => {
    const req = makeRequest('POST', { amount: 50 }, { Authorization: `Bearer ${bidderToken}` })
    req.user = bidder
    const res = await placeBid(req, { params: Promise.resolve({ id: activeAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(422)
    expect(body.code).toBe('BID_TOO_LOW')
  })

  it('returns 422 BID_SELF when bidder is the auction creator (BR-02)', async () => {
    const req = makeRequest('POST', { amount: 9999 }, { Authorization: `Bearer ${sellerToken}` })
    req.user = seller
    const res = await placeBid(req, { params: Promise.resolve({ id: activeAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(422)
    expect(body.code).toBe('BID_SELF')
  })

  it('returns 422 AUCTION_CLOSED when auction status is CLOSED (BR-05)', async () => {
    const req = makeRequest('POST', { amount: 999 }, { Authorization: `Bearer ${bidderToken}` })
    req.user = bidder
    const res = await placeBid(req, { params: Promise.resolve({ id: closedAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(422)
    expect(body.code).toBe('AUCTION_CLOSED')
  })

  it('returns 401 when not authenticated', async () => {
    const req = makeRequest('POST', { amount: 200 })
    const res = await placeBid(req, { params: Promise.resolve({ id: activeAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(401)
  })
})

describe('GET /api/auctions/:id/bids', () => {
  it('returns paginated bid list (public — no auth required, FR-14)', async () => {
    const req = makeRequest('GET', null, {}, `http://localhost/api/auctions/${activeAuction.id}/bids`)
    const res = await listBids(req, { params: Promise.resolve({ id: activeAuction.id }) })
    const body = await json(res)

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(Array.isArray(body.data)).toBe(true)
    // Should contain at least the valid bid placed above
    expect(body.data.length).toBeGreaterThan(0)
  })

  it('returns 404 for unknown auction id', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000001'
    const req = makeRequest('GET', null, {}, `http://localhost/api/auctions/${fakeId}/bids`)
    const res = await listBids(req, { params: Promise.resolve({ id: fakeId }) })
    const body = await json(res)

    expect(res.status).toBe(404)
  })
})
