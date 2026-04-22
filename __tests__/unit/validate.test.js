/**
 * Unit tests for lib/validate.js
 *
 * Tests all Zod schemas via the validate() wrapper.
 * No mocks needed — pure schema validation logic.
 *
 * @group unit
 * @traces NFR-05
 */
import { describe, it, expect } from 'vitest'
import {
  validate,
  registerSchema,
  loginSchema,
  placeBidSchema,
  createAuctionSchema,
  updateAuctionSchema,
  runTestsSchema,
  dbResetSchema,
  paginationSchema,
} from '../../lib/validate.js'

// =========================================================================
// registerSchema
// =========================================================================
describe('registerSchema', () => {
  it('passes with valid data', () => {
    const result = validate(registerSchema, {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'securepassword123',
    })
    expect(result.ok).toBe(true)
    expect(result.data.email).toBe('alice@example.com')
  })

  it('fails with invalid email', () => {
    const result = validate(registerSchema, {
      name: 'Alice',
      email: 'not-an-email',
      password: 'securepassword123',
    })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'email')).toBe(true)
  })

  it('fails with short password (under 8 chars)', () => {
    const result = validate(registerSchema, {
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'password')).toBe(true)
  })

  it('fails with missing name', () => {
    const result = validate(registerSchema, {
      email: 'alice@example.com',
      password: 'securepassword123',
    })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'name')).toBe(true)
  })
})

// =========================================================================
// loginSchema
// =========================================================================
describe('loginSchema', () => {
  it('passes with valid credentials', () => {
    const result = validate(loginSchema, {
      email: 'alice@example.com',
      password: 'mypassword',
    })
    expect(result.ok).toBe(true)
  })

  it('fails with missing password', () => {
    const result = validate(loginSchema, { email: 'alice@example.com' })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'password')).toBe(true)
  })

  it('fails with missing email', () => {
    const result = validate(loginSchema, { password: 'mypassword' })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'email')).toBe(true)
  })
})

// =========================================================================
// placeBidSchema
// =========================================================================
describe('placeBidSchema', () => {
  it('passes with a valid positive amount', () => {
    const result = validate(placeBidSchema, { amount: 150.5 })
    expect(result.ok).toBe(true)
    expect(result.data.amount).toBe(150.5)
  })

  it('fails with zero amount', () => {
    const result = validate(placeBidSchema, { amount: 0 })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'amount')).toBe(true)
  })

  it('fails with negative amount', () => {
    const result = validate(placeBidSchema, { amount: -50 })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'amount')).toBe(true)
  })

  it('fails with a non-numeric string', () => {
    const result = validate(placeBidSchema, { amount: 'lots' })
    expect(result.ok).toBe(false)
  })
})

// =========================================================================
// createAuctionSchema
// =========================================================================
describe('createAuctionSchema', () => {
  it('passes with all required fields', () => {
    const result = validate(createAuctionSchema, {
      title: 'Vintage watch',
      description: 'A beautiful timepiece',
      starting_price: 100,
    })
    expect(result.ok).toBe(true)
  })

  it('fails with missing title', () => {
    const result = validate(createAuctionSchema, {
      description: 'A watch',
      starting_price: 100,
    })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'title')).toBe(true)
  })

  it('fails with negative startingPrice', () => {
    const result = validate(createAuctionSchema, {
      title: 'Watch',
      description: 'Desc',
      starting_price: -10,
    })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'starting_price')).toBe(true)
  })
})

// =========================================================================
// runTestsSchema
// =========================================================================
describe('runTestsSchema', () => {
  it('passes with valid suite and mode', () => {
    const result = validate(runTestsSchema, { suite: 'unit', mode: 'sandbox' })
    expect(result.ok).toBe(true)
  })

  it('fails with invalid suite value', () => {
    const result = validate(runTestsSchema, { suite: 'invalid', mode: 'sandbox' })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'suite')).toBe(true)
  })

  it('fails with invalid mode value', () => {
    const result = validate(runTestsSchema, { suite: 'all', mode: 'production' })
    expect(result.ok).toBe(false)
    expect(result.errors.some((e) => e.field === 'mode')).toBe(true)
  })
})

// =========================================================================
// paginationSchema
// =========================================================================
describe('paginationSchema', () => {
  it('passes with default empty object (uses defaults)', () => {
    const result = validate(paginationSchema, {})
    expect(result.ok).toBe(true)
    expect(result.data.page).toBe(1)
    expect(result.data.limit).toBe(20)
  })

  it('passes with explicit page and limit', () => {
    const result = validate(paginationSchema, { page: '3', limit: '10' })
    expect(result.ok).toBe(true)
    expect(result.data.page).toBe(3)
    expect(result.data.limit).toBe(10)
  })

  it('coerces string numbers to integers', () => {
    const result = validate(paginationSchema, { page: '2' })
    expect(result.ok).toBe(true)
    expect(typeof result.data.page).toBe('number')
  })
})
