/**
 * @fileoverview JWT signing, verification, and extraction utilities.
 *
 * All token operations are centralised here. No other file in the
 * codebase calls `jsonwebtoken` directly. Tokens are signed with the
 * JWT_SECRET from lib/env.js and expire after JWT_EXPIRY seconds
 * (default 86400 = 24 hours).
 *
 * Token delivery: clients may send the token either as an
 * Authorization: Bearer <token> header OR as an httpOnly cookie
 * named by TOKEN_COOKIE_NAME. extractTokenFromRequest() checks both,
 * preferring the header.
 *
 * NFR-07 · FR-04.
 */

import jwt from 'jsonwebtoken'
import { getJwtSecret, getJwtExpiry } from './env.js'
import { AppError, AUTH_INVALID, AUTH_EXPIRED } from './errors.js'
import { TOKEN_COOKIE_NAME } from './constants.js'

/**
 * Signs a JWT token with the application secret.
 *
 * @param {{ sub: string, email: string, role: string, name: string }} payload
 *   The claims to embed. `sub` must be the user's UUID.
 * @returns {string} A signed JWT string.
 *
 * @example
 * const token = signToken({ sub: user.id, email: user.email, role: user.role, name: user.name })
 */
export function signToken(payload) {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: getJwtExpiry(),
    issuer: 'auctioncloud-as',
  })
}

/**
 * Verifies and decodes a JWT token string.
 * Throws an AppError on any failure so callers don't need to handle
 * `JsonWebTokenError` or `TokenExpiredError` directly.
 *
 * @param {string} token - The raw JWT string to verify.
 * @returns {{ sub: string, email: string, role: string, name: string, iat: number, exp: number }}
 *   The decoded and verified payload.
 * @throws {AppError} AUTH_EXPIRED (401) if the token has expired.
 * @throws {AppError} AUTH_INVALID (401) if the token is malformed or signature is invalid.
 *
 * @example
 * const payload = verifyToken(token)
 * req.user = payload
 */
export function verifyToken(token) {
  try {
    return jwt.verify(token, getJwtSecret(), { issuer: 'auctioncloud-as' })
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Token has expired. Please log in again.', AUTH_EXPIRED, 401)
    }
    throw new AppError('Token is invalid or has been tampered with.', AUTH_INVALID, 401)
  }
}

/**
 * Extracts the raw JWT string from an incoming Next.js Request.
 *
 * Checks in order:
 *  1. `Authorization: Bearer <token>` header
 *  2. httpOnly cookie named by TOKEN_COOKIE_NAME
 *
 * @param {Request} req - The incoming Next.js route handler Request object.
 * @returns {string|null} The raw token string, or null if not found.
 *
 * @example
 * const token = extractTokenFromRequest(req)
 * if (!token) throw new AppError('No token provided', AUTH_MISSING, 401)
 */
export function extractTokenFromRequest(req) {
  // 1. Authorization header
  const authHeader = req.headers.get('authorization') ?? req.headers.get('Authorization')
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim()
    if (token) return token
  }

  // 2. Cookie
  const cookieHeader = req.headers.get('cookie') ?? ''
  if (cookieHeader) {
    const cookies = Object.fromEntries(
      cookieHeader.split(';').map((c) => {
        const [key, ...rest] = c.trim().split('=')
        return [key.trim(), rest.join('=').trim()]
      })
    )
    if (cookies[TOKEN_COOKIE_NAME]) {
      return cookies[TOKEN_COOKIE_NAME]
    }
  }

  return null
}
