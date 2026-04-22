/**
 * @fileoverview Application error codes and AppError class.
 *
 * All 13 error codes are defined here as frozen constants.
 * Route handlers, services, and middleware all import from this file.
 * The numeric HTTP status code is intentionally NOT stored here —
 * it lives on the AppError instance so individual callers can
 * override it when the same code maps to different status codes
 * in different contexts.
 *
 * System Design reference: §12 Error Handling.
 */

/**
 * All machine-readable application error code constants.
 * These strings are returned in the `code` field of every error envelope.
 * They are frozen — no new codes may be added at runtime.
 *
 * @readonly
 * @enum {string}
 */
export const ERROR_CODES = Object.freeze({
  /** JWT token is missing from the request (no header, no cookie). */
  AUTH_MISSING: 'AUTH_MISSING',

  /** JWT token is present but signature verification failed or payload is malformed. */
  AUTH_INVALID: 'AUTH_INVALID',

  /** JWT token signature is valid but the token has passed its expiry time. */
  AUTH_EXPIRED: 'AUTH_EXPIRED',

  /** The authenticated user does not have permission to perform this action. */
  FORBIDDEN: 'FORBIDDEN',

  /** The requested resource does not exist in the database. */
  NOT_FOUND: 'NOT_FOUND',

  /** One or more request fields failed Zod schema validation. */
  VALIDATION_FAILED: 'VALIDATION_FAILED',

  /** A bid was placed on an auction whose close_at timestamp has passed. */
  AUCTION_CLOSED: 'AUCTION_CLOSED',

  /** An operation requires the auction to be ACTIVE but it is in a different status. */
  AUCTION_NOT_ACTIVE: 'AUCTION_NOT_ACTIVE',

  /** The bid amount is not strictly greater than the auction's current_price. */
  BID_TOO_LOW: 'BID_TOO_LOW',

  /** The bidder is the same user who created the auction (self-bidding is prohibited). */
  BID_SELF: 'BID_SELF',

  /** A user registration was attempted with an email that already exists. */
  DUPLICATE_EMAIL: 'DUPLICATE_EMAIL',

  /** An unexpected server-side error occurred (catch-all for unhandled exceptions). */
  SERVER_ERROR: 'SERVER_ERROR',

  /** A request to the cron endpoint was made without a valid x-cron-secret header. */
  CRON_UNAUTHORIZED: 'CRON_UNAUTHORIZED',

  /** Too many requests from this IP in the configured time window. */
  RATE_LIMITED: 'RATE_LIMITED',
})

// Named re-exports for convenience — import { AUTH_MISSING } from 'lib/errors.js'
export const {
  AUTH_MISSING,
  AUTH_INVALID,
  AUTH_EXPIRED,
  FORBIDDEN,
  NOT_FOUND,
  VALIDATION_FAILED,
  AUCTION_CLOSED,
  AUCTION_NOT_ACTIVE,
  BID_TOO_LOW,
  BID_SELF,
  DUPLICATE_EMAIL,
  SERVER_ERROR,
  CRON_UNAUTHORIZED,
  RATE_LIMITED,
} = ERROR_CODES

/**
 * Custom application error class.
 *
 * Thrown by service functions and middleware when a business rule is
 * violated or an expected failure occurs. Route handlers catch these
 * and convert them to HTTP responses via `fromAppError()` in lib/response.js.
 *
 * @extends Error
 *
 * @example
 * throw new AppError('Auction is not active', AUCTION_NOT_ACTIVE, 400)
 */
export class AppError extends Error {
  /**
   * @param {string}      message     - Human-readable error description.
   * @param {string}      code        - One of the ERROR_CODES constants.
   * @param {number}      statusCode  - HTTP status code to send in the response.
   * @param {Array|null}  [details]   - Optional field-level validation errors: [{field, message}].
   */
  constructor(message, code, statusCode, details = null) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.statusCode = statusCode
    this.details = details

    // Maintains proper stack trace in V8 (Node.js / Vercel Edge)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError)
    }
  }
}

/**
 * Type-guard: returns true if the given value is an AppError instance.
 *
 * @param {unknown} err - Any caught value.
 * @returns {err is AppError}
 */
export function isAppError(err) {
  return err instanceof AppError
}
