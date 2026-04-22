
/**
 * lib/rateLimit.js
 * In-process rate limiter for Next.js API routes.
 *
 * Uses a module-level Map to track request counts per key within a sliding
 * window. Suitable for serverless deployments on a single Vercel function
 * instance — state is ephemeral and not shared across instances. For
 * multi-instance deployments, replace the Map with an Upstash Redis store.
 *
 * Usage:
 *   const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5 })
 *   // in a route handler:
 *   const result = limiter.check(req)
 *   if (!result.allowed) return error(result.message, result.statusCode)
 */

import { AppError, ERROR_CODES } from './errors.js'

/** @type {Map<string, { count: number, resetAt: number }>} */
const store = new Map()

/**
 * Clears all rate limit entries. Exported only for use in tests —
 * never call this in production code.
 */
export function _testResetStore() { store.clear() }

/**
 * Cleans up expired entries to prevent unbounded memory growth.
 * Called internally before each check.
 *
 * @param {number} now - Current timestamp in ms.
 * @returns {void}
 */
function pruneExpired(now) {
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) {
      store.delete(key)
    }
  }
}

/**
 * Extracts a stable key from the incoming request.
 * Uses the x-forwarded-for header for clients behind a proxy,
 * falling back to a generic key in edge environments where the
 * real IP is not available.
 *
 * @param {Request} req - The incoming Next.js request object.
 * @param {string}  [suffix=''] - Optional suffix to namespace limiters.
 * @returns {string} The rate limit key for this request.
 */
function getKey(req, suffix = '') {
  const forwarded = req.headers?.get?.('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown'
  return `${ip}:${suffix}`
}

/**
 * Creates a rate limiter instance with a fixed window and max request count.
 *
 * @param {object} options
 * @param {number} options.windowMs - Time window in milliseconds.
 * @param {number} options.max      - Maximum requests allowed in the window.
 * @param {string} [options.suffix] - Namespace key suffix (e.g. 'auth', 'bid').
 * @returns {{ check: (req: Request) => void }} Limiter with a check() method.
 * @throws {AppError} RATE_LIMITED (429) when the limit is exceeded.
 */
export function rateLimit({ windowMs, max, suffix = '' }) {
  /**
   * Checks the rate limit for the given request.
   * Throws AppError(RATE_LIMITED, 429) if the limit is exceeded.
   *
   * @param {Request} req - The incoming Next.js request object.
   * @throws {AppError} RATE_LIMITED (429) if the window limit is exceeded.
   */
  function check(req) {
    const now = Date.now()
    pruneExpired(now)

    const key = getKey(req, suffix)
    const entry = store.get(key)

    if (!entry || entry.resetAt <= now) {
      // First request in this window — initialise a fresh entry.
      store.set(key, { count: 1, resetAt: now + windowMs })
      return
    }

    entry.count += 1

    if (entry.count > max) {
      const retryAfterSecs = Math.ceil((entry.resetAt - now) / 1000)
      throw new AppError(
        `Too many requests. Please try again in ${retryAfterSecs} seconds.`,
        ERROR_CODES.RATE_LIMITED,
        429
      )
    }
  }

  return { check }
}

/**
 * Pre-configured limiter for authentication endpoints.
 * Allows 5 requests per 15 minutes per IP (NFR-07, NFR-08).
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  suffix: 'auth',
})

/**
 * Pre-configured limiter for bid placement.
 * Allows 30 requests per minute per IP (NFR-08).
 */
export const bidLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  suffix: 'bid',
})
