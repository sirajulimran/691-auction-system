// @test-mode: read-only
/**
 * Unit tests for lib/response.js — plain envelope builders.
 *
 * success(), error(), paginatedSuccess(), fromAppError() return plain objects.
 * jsonSuccess(), jsonError(), jsonFromAppError() return NextResponse — tested
 * separately in feature tests that can import next/server.
 *
 * @group unit
 * @traces NFR-12
 */
import { describe, it, expect } from 'vitest'
import { success, error, paginatedSuccess, fromAppError } from '../../lib/response.js'
import { AppError, ERROR_CODES } from '../../lib/errors.js'

// =========================================================================
// success()
// =========================================================================
describe('success()', () => {
  it('sets success: true', () => {
    expect(success({ id: 1 }).success).toBe(true)
  })

  it('wraps data under the data key', () => {
    const result = success({ id: 1, name: 'Alice' })
    expect(result.data.id).toBe(1)
    expect(result.data.name).toBe('Alice')
  })

  it('data is null when omitted', () => {
    expect(success().data).toBeNull()
  })

  it('includes a valid ISO timestamp', () => {
    const { timestamp } = success({})
    expect(typeof timestamp).toBe('string')
    expect(new Date(timestamp).getTime()).not.toBeNaN()
  })

  it('stores the message', () => {
    expect(success({}, 'Created').message).toBe('Created')
  })

  it('defaults statusCode to 200', () => {
    expect(success({}).statusCode).toBe(200)
  })

  it('accepts a custom statusCode', () => {
    expect(success({}, null, 201).statusCode).toBe(201)
  })
})

// =========================================================================
// error()
// =========================================================================
describe('error()', () => {
  it('sets success: false', () => {
    expect(error('Bad input', 'VALIDATION_ERROR', 400).success).toBe(false)
  })

  it('sets data to null', () => {
    expect(error('Oops', 'SERVER_ERROR', 500).data).toBeNull()
  })

  it('stores message, code, and statusCode at root level', () => {
    const result = error('Not found', 'NOT_FOUND', 404)
    expect(result.message).toBe('Not found')
    expect(result.code).toBe('NOT_FOUND')
    expect(result.statusCode).toBe(404)
  })

  it('details is null when not provided', () => {
    expect(error('Oops', 'SERVER_ERROR', 500).details).toBeNull()
  })

  it('stores validation details when provided', () => {
    const details = [{ field: 'email', message: 'required' }]
    expect(error('Validation failed', 'VALIDATION_ERROR', 400, details).details).toEqual(details)
  })

  it('includes a valid ISO timestamp', () => {
    const { timestamp } = error('Oops', 'SERVER_ERROR', 500)
    expect(new Date(timestamp).getTime()).not.toBeNaN()
  })
})

// =========================================================================
// paginatedSuccess()
// =========================================================================
describe('paginatedSuccess()', () => {
  const items = [{ id: 1 }, { id: 2 }]

  it('sets success: true', () => {
    expect(paginatedSuccess(items, 50, 1, 10).success).toBe(true)
  })

  it('wraps items under data.items', () => {
    expect(paginatedSuccess(items, 50, 1, 10).data.items).toHaveLength(2)
  })

  it('calculates totalPages correctly', () => {
    expect(paginatedSuccess(items, 50, 1, 10).data.pagination.totalPages).toBe(5)
  })

  it('sets hasNext true when not on last page', () => {
    expect(paginatedSuccess(items, 50, 2, 10).data.pagination.hasNext).toBe(true)
  })

  it('sets hasNext false on last page', () => {
    expect(paginatedSuccess(items, 50, 5, 10).data.pagination.hasNext).toBe(false)
  })

  it('sets hasPrev false on first page', () => {
    expect(paginatedSuccess(items, 50, 1, 10).data.pagination.hasPrev).toBe(false)
  })

  it('sets hasPrev true after first page', () => {
    expect(paginatedSuccess(items, 50, 2, 10).data.pagination.hasPrev).toBe(true)
  })
})

// =========================================================================
// fromAppError()
// =========================================================================
describe('fromAppError()', () => {
  it('maps AppError message correctly', () => {
    const err = new AppError('Not found', ERROR_CODES.NOT_FOUND, 404)
    expect(fromAppError(err).message).toBe('Not found')
  })

  it('maps AppError code correctly', () => {
    const err = new AppError('Forbidden', ERROR_CODES.FORBIDDEN, 403)
    expect(fromAppError(err).code).toBe(ERROR_CODES.FORBIDDEN)
  })

  it('maps AppError statusCode correctly', () => {
    const err = new AppError('Unauthorised', ERROR_CODES.UNAUTHORIZED, 401)
    expect(fromAppError(err).statusCode).toBe(401)
  })

  it('sets success: false', () => {
    const err = new AppError('Oops', ERROR_CODES.INTERNAL_ERROR, 500)
    expect(fromAppError(err).success).toBe(false)
  })
})
