/**
 * @fileoverview Standard response envelope factory.
 *
 * Every API route returns one of two shapes — success or error — both
 * conforming to the envelope defined in System Design §12.
 *
 * TWO LAYERS:
 *  - Pure envelope builders: success(), error(), paginatedSuccess(), fromAppError()
 *    → return plain objects (useful for unit tests and composition)
 *  - Response factories: jsonSuccess(), jsonError(), jsonFromAppError()
 *    → wrap the envelope in NextResponse.json() and return a real HTTP Response
 *
 * Route handlers MUST use the json* variants so Next.js gets a proper Response.
 */

import { NextResponse } from 'next/server'

// ---------------------------------------------------------------------------
// HTTP Response factories — USE THESE IN ROUTE HANDLERS
// ---------------------------------------------------------------------------

/**
 * Returns a NextResponse with a success envelope.
 * @param {*}      data
 * @param {string} [message]
 * @param {number} [statusCode=200]
 * @returns {NextResponse}
 */
export function jsonSuccess(data, message = null, statusCode = 200) {
  return NextResponse.json(success(data, message, statusCode), { status: statusCode })
}

/**
 * Returns a NextResponse with an error envelope.
 * @param {string} message
 * @param {string} code
 * @param {number} statusCode
 * @param {Array|null} [details]
 * @returns {NextResponse}
 */
export function jsonError(message, code, statusCode, details = null) {
  return NextResponse.json(error(message, code, statusCode, details), { status: statusCode })
}

/**
 * Converts an AppError into a NextResponse.
 * @param {import('./errors.js').AppError} appError
 * @returns {NextResponse}
 */
export function jsonFromAppError(appError) {
  const envelope = fromAppError(appError)
  return NextResponse.json(envelope, { status: envelope.statusCode })
}

/**
 * Builds a successful response envelope.
 *
 * @param {*}      data        - The payload to return to the client. Can be any JSON-serialisable value.
 * @param {string} [message]   - Optional human-readable success message.
 * @param {number} [statusCode=200] - HTTP status code. Defaults to 200.
 * @returns {{ success: true, data: *, message: string|null, timestamp: string, statusCode: number }}
 */
export function success(data, message = null, statusCode = 200) {
  return {
    success: true,
    data: data ?? null,
    message: message ?? null,
    timestamp: new Date().toISOString(),
    statusCode,
  }
}

/**
 * Builds a paginated success response envelope.
 * Extends the standard success envelope with a `pagination` block.
 *
 * @param {Array}  items      - The page of items.
 * @param {number} total      - Total record count across all pages.
 * @param {number} page       - Current page number (1-based).
 * @param {number} limit      - Items per page.
 * @param {string} [message]  - Optional human-readable message.
 * @returns {{ success: true, data: { items: Array, pagination: object }, message: string|null, timestamp: string, statusCode: number }}
 */
export function paginatedSuccess(items, total, page, limit, message = null) {
  const totalPages = Math.ceil(total / limit)
  return {
    success: true,
    data: {
      items,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    },
    message: message ?? null,
    timestamp: new Date().toISOString(),
    statusCode: 200,
  }
}

/**
 * Builds an error response envelope.
 *
 * @param {string}      message     - Human-readable error message.
 * @param {string}      code        - Machine-readable error code (from lib/errors.js constants).
 * @param {number}      statusCode  - HTTP status code, e.g. 400, 401, 403, 404, 500.
 * @param {Array|null}  [details]   - Optional array of field-level validation errors: [{field, message}].
 * @returns {{ success: false, data: null, message: string, code: string, details: Array|null, timestamp: string, statusCode: number }}
 */
export function error(message, code, statusCode, details = null) {
  return {
    success: false,
    data: null,
    message,
    code,
    details: details ?? null,
    timestamp: new Date().toISOString(),
    statusCode,
  }
}

/**
 * Converts an AppError instance into an error envelope object.
 * Route handlers can call this on any caught AppError rather than
 * manually building the envelope.
 *
 * @param {import('./errors.js').AppError} appError - The caught AppError instance.
 * @returns {{ success: false, data: null, message: string, code: string, details: Array|null, timestamp: string, statusCode: number }}
 */
export function fromAppError(appError) {
  return error(appError.message, appError.code, appError.statusCode, appError.details ?? null)
}
