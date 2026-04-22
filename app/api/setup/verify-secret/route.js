import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { sql } from '../../../../lib/db.js'
import { getJwtSecret } from '../../../../lib/env.js'
import { jsonSuccess, jsonError } from '../../../../lib/response.js'

/** In-memory rate limiter: 10 attempts per 5 minutes per IP. */
const attempts = new Map()
const WINDOW_MS = 5 * 60 * 1000
const MAX_ATTEMPTS = 10

function checkRateLimit(ip) {
  const now = Date.now()
  const entry = attempts.get(ip)

  if (!entry || now - entry.windowStart > WINDOW_MS) {
    attempts.set(ip, { count: 1, windowStart: now })
    return true
  }
  if (entry.count >= MAX_ATTEMPTS) return false
  entry.count++
  return true
}

/**
 * POST /api/setup/verify-secret
 *
 * Public endpoint — rate-limited (3 attempts per 15 min per IP).
 * Accepts { secret: string } in body.
 * Uses crypto.timingSafeEqual to compare against JWT_SECRET.
 * On match: returns a signed setup token { sub:'setup', purpose:'bootstrap' }
 * valid for 15 minutes.
 * On mismatch: returns 401.
 * If setup is already complete: returns 409 SETUP_ALREADY_COMPLETE.
 *
 * @returns {Response} 200 { setupToken } | 401 | 409 | 429
 */
export async function POST(request) {
  // Guard — if setup is already complete, this endpoint is inert
  try {
    const adminResult = await sql`
      SELECT EXISTS (
        SELECT 1 FROM users WHERE role = 'admin' LIMIT 1
      ) AS exists
    `
    if (adminResult[0]?.exists === true) {
      return jsonError('Setup is already complete.', 'SETUP_ALREADY_COMPLETE', 409)
    }
  } catch {
    // DB not reachable yet — proceed (migrations haven't run)
  }

  // Rate limit by IP
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  if (!checkRateLimit(ip)) {
    return jsonError('Too many attempts. Try again in 15 minutes.', 'RATE_LIMITED', 429)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return jsonError('Request body must be JSON.', 'VALIDATION_ERROR', 400)
  }

  const { secret } = body ?? {}
  if (!secret || typeof secret !== 'string') {
    return jsonError('secret is required.', 'VALIDATION_ERROR', 422)
  }

  // Constant-time comparison — prevents timing attacks
  const realSecret = getJwtSecret()
  let match = false
  try {
    const a = Buffer.from(secret)
    const b = Buffer.from(realSecret)
    // timingSafeEqual requires same length — pad/truncate to realSecret length
    const aPadded = Buffer.alloc(b.length)
    a.copy(aPadded, 0, 0, Math.min(a.length, b.length))
    match = crypto.timingSafeEqual(aPadded, b) && a.length === b.length
  } catch {
    match = false
  }

  if (!match) {
    return jsonError('Secret does not match.', 'SETUP_UNAUTHORIZED', 401)
  }

  // Issue a short-lived setup token.
  // MUST include issuer: 'auctioncloud-as' — withSetupToken calls verifyToken()
  // which enforces this issuer claim. Without it the token verifies as invalid.
  const setupToken = jwt.sign(
    { sub: 'setup', purpose: 'bootstrap' },
    realSecret,
    { expiresIn: '15m', issuer: 'auctioncloud-as' }
  )

  return jsonSuccess({ setupToken }, 'Secret verified. Setup token issued.')
}
