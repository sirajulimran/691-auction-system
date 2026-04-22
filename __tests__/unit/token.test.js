/**
 * Unit tests for lib/token.js
 *
 * Uses real jsonwebtoken — no mocks needed for core signing/verification.
 * Mocks lib/env.js to control JWT_SECRET without needing .env file.
 *
 * @group unit
 * @traces FR-04, NFR-07
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { SignJWT } from 'jose'

vi.mock('../../lib/env.js', () => ({
  validateEnv:   vi.fn(),
  getJwtSecret:  vi.fn(() => 'test-secret-at-least-32-chars-long!!'),
  getJwtExpiry:  vi.fn(() => 86400),
  getDatabaseUrl: vi.fn(() => 'postgres://test'),
  isEnvSet:      vi.fn(() => true),
  getSmtpConfig: vi.fn(() => ({})),
  getPusherConfig: vi.fn(() => ({})),
  getCronSecret: vi.fn(() => 'test-cron'),
  getAdminResetPassphrase: vi.fn(() => 'test-passphrase'),
  getAppUrl: vi.fn(() => 'http://localhost:3000'),
}))

import {
  signToken,
  verifyToken,
  extractTokenFromRequest,
} from '../../lib/token.js'
import { ERROR_CODES } from '../../lib/errors.js'
import { TOKEN_COOKIE_NAME } from '../../lib/constants.js'

// =========================================================================

const PAYLOAD = { sub: 'user-1', email: 'alice@test.com', role: 'user', name: 'Alice' }

beforeEach(() => { vi.clearAllMocks() })

// =========================================================================
// signToken()
// =========================================================================
describe('signToken()', () => {
  it('returns a non-empty string', () => {
    const t = signToken(PAYLOAD)
    expect(typeof t).toBe('string')
    expect(t.length).toBeGreaterThan(10)
  })

  it('returns a string with 3 JWT segments', () => {
    const t = signToken(PAYLOAD)
    expect(t.split('.')).toHaveLength(3)
  })
})

// =========================================================================
// verifyToken()
// =========================================================================
describe('verifyToken()', () => {
  it('returns correct payload for a valid token', () => {
    const t = signToken(PAYLOAD)
    const decoded = verifyToken(t)
    expect(decoded.sub).toBe('user-1')
    expect(decoded.email).toBe('alice@test.com')
    expect(decoded.role).toBe('user')
  })

  it('throws AUTH_EXPIRED on an expired token', async () => {
    // Sign a token that expired 1 second ago using jsonwebtoken directly
    // We import it here to craft a bad token without going through signToken().
    const jwt = await import('jsonwebtoken')
    const expired = jwt.default.sign(PAYLOAD, 'test-secret-at-least-32-chars-long!!', {
      expiresIn: -1,
    })

    expect(() => verifyToken(expired)).toThrow(
      expect.objectContaining({ code: ERROR_CODES.AUTH_EXPIRED })
    )
  })

  it('throws AUTH_INVALID on a tampered token', () => {
    const t = signToken(PAYLOAD)
    const tampered = t.slice(0, -5) + 'XXXXX'

    expect(() => verifyToken(tampered)).toThrow(
      expect.objectContaining({ code: ERROR_CODES.AUTH_INVALID })
    )
  })

  it('throws AUTH_INVALID on a token signed with a different secret', async () => {
    const jwt = await import('jsonwebtoken')
    const wrongSecret = jwt.default.sign(PAYLOAD, 'completely-different-secret-value')

    expect(() => verifyToken(wrongSecret)).toThrow(
      expect.objectContaining({ code: ERROR_CODES.AUTH_INVALID })
    )
  })
})

// =========================================================================
// extractTokenFromRequest()
// =========================================================================
describe('extractTokenFromRequest()', () => {
  const mockReq = (headers = {}, cookieHeader = '') => ({
    headers: {
      // extractTokenFromRequest reads req.headers.get('cookie') so the cookie
      // string must live in the headers map, not a separate cookies object.
      get: (name) => {
        const key = name.toLowerCase()
        if (key === 'cookie' && cookieHeader) return cookieHeader
        return headers[key] ?? null
      },
    },
  })

  it('extracts token from Authorization Bearer header', () => {
    const t = signToken(PAYLOAD)
    const req = mockReq({ authorization: `Bearer ${t}` })
    expect(extractTokenFromRequest(req)).toBe(t)
  })

  it('extracts token from cookie when no Authorization header', () => {
    const t = signToken(PAYLOAD)
    // Use the constant directly — if the cookie name changes in constants.js,
    // this test automatically tracks it without needing a manual update.
    const req = mockReq({}, `${TOKEN_COOKIE_NAME}=${t}; Path=/`)
    expect(extractTokenFromRequest(req)).toBe(t)
  })

  it('returns null when neither header nor cookie present', () => {
    const req = mockReq()
    expect(extractTokenFromRequest(req)).toBeNull()
  })

  it('prefers Bearer header over cookie', () => {
    const t1 = signToken(PAYLOAD)
    const t2 = signToken({ ...PAYLOAD, sub: 'user-2' })
    const req = mockReq(
      { authorization: `Bearer ${t1}` },
      `auction_token=${t2}; Path=/`
    )
    expect(extractTokenFromRequest(req)).toBe(t1)
  })
})
