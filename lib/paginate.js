/**
 * @fileoverview Pagination helpers for REST API list endpoints.
 *
 * parsePagination() reads `page` and `limit` from URL search params,
 * clamps them to safe bounds, and returns the `offset` needed for SQL.
 * paginatedResponse() wraps a page of database rows in the standard
 * paginated data envelope.
 *
 * Used by all GET list endpoints and the paginatedSuccess() response helper.
 * NFR-12 (standard pagination format).
 */

import { PAGINATION } from './constants.js'

/**
 * Parses and normalises pagination parameters from a URL search params object.
 *
 * @param {URLSearchParams} searchParams - The request URL's search params.
 * @returns {{ page: number, limit: number, offset: number }}
 *   Normalised pagination values safe to pass directly to SQL LIMIT/OFFSET.
 *
 * @example
 * const { page, limit, offset } = parsePagination(new URL(req.url).searchParams)
 * const rows = await sql`SELECT * FROM users LIMIT ${limit} OFFSET ${offset}`
 */
export function parsePagination(searchParams) {
  let page = parseInt(searchParams.get('page') ?? '1', 10)
  let limit = parseInt(searchParams.get('limit') ?? String(PAGINATION.DEFAULT_LIMIT), 10)

  // Clamp to safe bounds
  if (isNaN(page) || page < 1) page = PAGINATION.DEFAULT_PAGE
  if (isNaN(limit) || limit < 1) limit = PAGINATION.DEFAULT_LIMIT
  if (limit > PAGINATION.MAX_LIMIT) limit = PAGINATION.MAX_LIMIT

  const offset = (page - 1) * limit

  return { page, limit, offset }
}

/**
 * Wraps a page of database rows in the standard paginated data envelope.
 * The `total` value must come from a separate COUNT(*) query — do not
 * use rows.length here.
 *
 * @param {Array}  rows   - The current page of items returned from the database.
 * @param {number} total  - Total record count across ALL pages (from COUNT(*)).
 * @param {number} page   - The current page number (1-based).
 * @param {number} limit  - The number of items per page.
 * @returns {{
 *   items: Array,
 *   pagination: {
 *     total: number,
 *     page: number,
 *     limit: number,
 *     totalPages: number,
 *     hasNext: boolean,
 *     hasPrev: boolean
 *   }
 * }}
 *
 * @example
 * const { items, pagination } = paginatedResponse(rows, Number(countResult[0].count), page, limit)
 * return NextResponse.json(success({ items, pagination }))
 */
export function paginatedResponse(rows, total, page, limit) {
  const totalPages = limit > 0 ? Math.ceil(total / limit) : 0
  return {
    items: rows,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  }
}
