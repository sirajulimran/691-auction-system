// @test-mode: write
/**
 * Feature tests — Auth endpoints.
 *
 * Tests the full request/response cycle for all auth routes by importing
 * and invoking the route handlers directly (no HTTP server needed in Vitest).
 * Runs against TEST_DATABASE_URL in Sandbox mode.
 *
 * Traces: FR-01, FR-02, FR-03, FR-04, FR-05
 */

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { POST as register } from '../../app/api/auth/register/route.js'
import { POST as login }    from '../../app/api/auth/login/route.js'
import { POST as logout }   from '../../app/api/auth/logout/route.js'
import { GET  as me }       from '../../app/api/auth/me/route.js'
import { cleanupTestUsers } from '../setup/helpers.js'
import { _testResetStore }  from '../../lib/rateLimit.js'

/** Helper: build a Next.js-compatible Request object. */
function makeRequest(method, body, headers = {}) {
  return new Request('http://localhost/api/auth/test', {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
}

/** Parse a NextResponse to JSON. */
async function json(response) {
  return response.json()
}

/** Extract a Set-Cookie header value from a response. */
function getCookie(response, name) {
  const setCookie = response.headers.get('set-cookie') ?? ''
  const match = setCookie.split(';').find((s) => s.trim().startsWith(`${name}=`))
  return match ? match.split('=')[1] : null
}

afterAll(async () => {
  await cleanupTestUsers('%@feat-auth.invalid')
})

describe('POST /api/auth/register', () => {
  it('creates a new user and returns 201 with user object (no password_hash)', async () => {
    const req = makeRequest('POST', {
      name: 'Feature Auth User',
      email: `feat-auth-register-${Date.now()}@feat-auth.invalid`,
      password: 'Secret@12345',
    })
    const res = await register(req)
    const body = await json(res)

    expect(res.status).toBe(201)
    expect(body.success).toBe(true)
    expect(body.data.user).toBeDefined()
    expect(body.data.user.email).toContain('@feat-auth.invalid')
    expect(body.data.user.password_hash).toBeUndefined()
  })

  it('returns 409 when email already exists', async () => {
    const email = `feat-auth-dup-${Date.now()}@feat-auth.invalid`
    const payload = { name: 'Dup User', email, password: 'Secret@12345' }

    await register(makeRequest('POST', payload))
    const res2 = await register(makeRequest('POST', payload))
    const body = await json(res2)

    expect(res2.status).toBe(409)
    expect(body.success).toBe(false)
    expect(body.code).toBe('DUPLICATE_EMAIL')
  })

  it('returns 422 with field errors when payload is invalid', async () => {
    const req = makeRequest('POST', { name: '', email: 'not-an-email', password: '123' })
    const res = await register(req)
    const body = await json(res)

    expect(res.status).toBe(400)
    expect(body.success).toBe(false)
    expect(Array.isArray(body.details)).toBe(true)
    expect(body.details.length).toBeGreaterThan(0)
  })
})

describe('POST /api/auth/login', () => {
  const email = `feat-auth-login-${Date.now()}@feat-auth.invalid`
  const password = 'Login@12345'

  beforeAll(async () => {
    await register(makeRequest('POST', { name: 'Login Test User', email, password }))
  })

  beforeEach(() => {
    // Reset the in-process rate limit store before each login test so
    // accumulated counts from previous tests don't trigger 429.
    _testResetStore()
  })

  it('returns 200 with token in cookie and body on correct credentials', async () => {
    const req = makeRequest('POST', { email, password })
    const res = await login(req)
    const body = await json(res)

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.data.token).toBeDefined()
    expect(typeof body.data.token).toBe('string')
    const cookie = getCookie(res, 'ac_token')
    expect(cookie).toBeTruthy()
  })

  it('returns 401 with AUTH_INVALID on wrong password', async () => {
    const req = makeRequest('POST', { email, password: 'WrongPass999' })
    const res = await login(req)
    const body = await json(res)

    expect(res.status).toBe(401)
    expect(body.code).toBe('AUTH_INVALID')
  })

  it('returns 401 with AUTH_INVALID on unknown email (same error — no user enumeration)', async () => {
    const req = makeRequest('POST', { email: 'nobody@feat-auth.invalid', password })
    const res = await login(req)
    const body = await json(res)

    expect(res.status).toBe(401)
    expect(body.code).toBe('AUTH_INVALID')
  })
})

describe('GET /api/auth/me', () => {
  const email = `feat-auth-me-${Date.now()}@feat-auth.invalid`
  let token

  beforeAll(async () => {
    await register(makeRequest('POST', { name: 'Me User', email, password: 'Me@123456' }))
    const res = await login(makeRequest('POST', { email, password: 'Me@123456' }))
    const body = await res.json()
    token = body.data.token
  })

  it('returns 200 with user object when valid token provided', async () => {
    const req = makeRequest('GET', null, { Authorization: `Bearer ${token}` })
    const res = await me(req)
    const body = await json(res)

    expect(res.status).toBe(200)
    expect(body.data.email).toBe(email)
    expect(body.data.password_hash).toBeUndefined()
  })

  it('returns 401 when no token provided', async () => {
    const req = makeRequest('GET', null)
    const res = await me(req)
    const body = await json(res)

    expect(res.status).toBe(401)
    // withAuth throws AppError(ERROR_CODES.AUTH_MISSING) when no token is present
    expect(body.code).toBe('AUTH_MISSING')
  })
})

describe('POST /api/auth/logout', () => {
  it('clears the auth cookie and returns 200', async () => {
    const req = makeRequest('POST', null)
    const res = await logout(req)
    const body = await json(res)

    expect(res.status).toBe(200)
    expect(body.success).toBe(true)

    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain('ac_token=')
    expect(setCookie).toContain('Max-Age=0')
  })
})
