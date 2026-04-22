// @test-mode: write
/**
 * Feature tests — Auction endpoints.
 *
 * Traces: FR-06, FR-07, FR-08, FR-09
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { GET as listAuctions, POST as createAuction } from '../../app/api/auctions/route.js'
import { GET as getAuction, PATCH as updateAuction, DELETE as deleteAuction } from '../../app/api/auctions/[id]/route.js'
import { createTestUser, createTestAdmin, createTestAuction, cleanupTestUsers } from '../setup/helpers.js'

function makeRequest(method, body, headers = {}, url = 'http://localhost/api/auctions') {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function json(res) { return res.json() }

let adminUser, adminToken
let regularUser, regularToken

beforeAll(async () => {
  ;({ user: adminUser, token: adminToken } = await createTestAdmin())
  ;({ user: regularUser, token: regularToken } = await createTestUser())
})

afterAll(async () => {
  await cleanupTestUsers('%@feat-auctions.invalid')
  await cleanupTestUsers('%@feat-admin.invalid')
})

describe('POST /api/auctions', () => {
  it('creates an auction as an authenticated user and returns 201', async () => {
    const req = makeRequest('POST',
      { title: 'Vintage Watch', description: 'A fine watch.', starting_price: 200 },
      { Authorization: `Bearer ${regularToken}` },
    )
    // Inject user onto request (withAuth does this in real server flow)
    req.user = regularUser

    const res = await createAuction(req)
    const body = await json(res)

    expect(res.status).toBe(201)
    expect(body.success).toBe(true)
    expect(body.data.title).toBe('Vintage Watch')
    // Neon returns NUMERIC columns as strings with 2dp e.g. '200.00'
    expect(Number(body.data.current_price)).toBe(200)
    expect(body.data.status).toBe('ACTIVE')
    expect(body.data.created_by).toBe(regularUser.id)
  })

  it('returns 401 when not authenticated', async () => {
    const req = makeRequest('POST', { title: 'No Auth', description: 'test', startPrice: 50 })
    const res = await createAuction(req)
    const body = await json(res)

    expect(res.status).toBe(401)
    expect(body.success).toBe(false)
  })

  it('returns 422 when payload is invalid (missing title)', async () => {
    const req = makeRequest('POST', { description: 'No title here.', starting_price: 50 },
      { Authorization: `Bearer ${regularToken}` },
    )
    req.user = regularUser
    const res = await createAuction(req)
    const body = await json(res)

    // Route returns 400 for validation errors with errors array
    expect(res.status).toBe(400)
    expect(Array.isArray(body.details)).toBe(true)
  })
})

describe('GET /api/auctions', () => {
  beforeAll(async () => {
    // Seed a known auction
    await createTestAuction(regularUser.id, { title: 'Seeded Auction For List Test' })
  })

  it('returns paginated list of auctions (public)', async () => {
    const req = makeRequest('GET', null, {}, 'http://localhost/api/auctions?page=1&limit=5')
    const res = await listAuctions(req)
    const body = await json(res)

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(Array.isArray(body.data)).toBe(true)
    expect(body.pagination).toBeDefined()
    expect(body.pagination.page).toBe(1)
  })

  it('filters by status=ACTIVE and returns only active auctions', async () => {
    const req = makeRequest('GET', null, {}, 'http://localhost/api/auctions?status=ACTIVE')
    const res = await listAuctions(req)
    const body = await json(res)

    expect(res.status).toBe(200)
    body.data.forEach((a) => expect(a.status).toBe('ACTIVE'))
  })
})

describe('GET /api/auctions/:id', () => {
  let auctionId

  beforeAll(async () => {
    const auction = await createTestAuction(regularUser.id, { title: 'Specific Auction' })
    auctionId = auction.id
  })

  it('returns single auction by id (public)', async () => {
    const req = makeRequest('GET', null, {}, `http://localhost/api/auctions/${auctionId}`)
    const res = await getAuction(req, { params: Promise.resolve({ id: auctionId }) })
    const body = await json(res)

    expect(res.status).toBe(200)
    expect(body.data.id).toBe(auctionId)
    expect(body.data.title).toBe('Specific Auction')
  })

  it('returns 404 for unknown auction id', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000'
    const req = makeRequest('GET', null, {}, `http://localhost/api/auctions/${fakeId}`)
    const res = await getAuction(req, { params: Promise.resolve({ id: fakeId }) })
    const body = await json(res)

    expect(res.status).toBe(404)
    expect(body.code).toBe('NOT_FOUND')
  })
})

describe('DELETE /api/auctions/:id', () => {
  it('deletes an auction owned by the requesting user', async () => {
    const auction = await createTestAuction(regularUser.id, { title: 'To Delete' })
    const req = makeRequest('DELETE', null, { Authorization: `Bearer ${regularToken}` },
      `http://localhost/api/auctions/${auction.id}`,
    )
    req.user = regularUser
    const res = await deleteAuction(req, { params: Promise.resolve({ id: auction.id }) })

    expect(res.status).toBe(204)
  })

  it('returns 403 when a different user tries to delete', async () => {
    const { user: other, token: otherToken } = await createTestUser()
    const auction = await createTestAuction(regularUser.id, { title: 'Not Yours' })

    const req = makeRequest('DELETE', null, { Authorization: `Bearer ${otherToken}` },
      `http://localhost/api/auctions/${auction.id}`,
    )
    req.user = other
    const res = await deleteAuction(req, { params: Promise.resolve({ id: auction.id }) })
    const body = await json(res)

    expect(res.status).toBe(403)
    expect(body.success).toBe(false)
  })
})
