/**
 * @fileoverview Request validation using Zod.
 *
 * Exports the `validate()` helper and all canonical Zod request schemas.
 * Route handlers import the relevant schema and call validate() before
 * touching any service function. This is the single place where all
 * input shapes are defined — no ad-hoc validation elsewhere.
 *
 * System Design reference: §13 Request Validation.
 */

import { z } from 'zod'
import { PAGINATION } from './constants.js'

/**
 * Validates `data` against a Zod schema and returns a discriminated result.
 * Never throws — callers check `result.ok` before proceeding.
 *
 * @template T
 * @param {z.ZodSchema<T>} schema - Any Zod schema.
 * @param {unknown}        data   - The raw data to validate (usually parsed request body).
 * @returns {{ ok: true, data: T } | { ok: false, errors: Array<{field: string, message: string}> }}
 *
 * @example
 * const result = validate(loginSchema, await req.json())
 * if (!result.ok) return NextResponse.json(error(...), { status: 400 })
 */
export function validate(schema, data) {
  const result = schema.safeParse(data)
  if (result.success) {
    return { ok: true, data: result.data }
  }
  const errors = result.error.issues.map((issue) => ({
    field: issue.path.join('.') || '_root',
    message: issue.message,
  }))
  return { ok: false, errors }
}

// ─────────────────────────────────────────────────────────────────────────────
// Auth Schemas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schema for POST /api/auth/register request body.
 * Traces: FR-01, FR-02.
 */
export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required' })
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters')
    .trim(),
  email: z
    .string({ required_error: 'Email is required' })
    .email('Must be a valid email address')
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
})

/**
 * Schema for POST /api/auth/login request body.
 * Traces: FR-03.
 */
export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required' })
    .email('Must be a valid email address')
    .toLowerCase()
    .trim(),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
})

// ─────────────────────────────────────────────────────────────────────────────
// Auction Schemas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schema for POST /api/auctions request body.
 * Traces: FR-08.
 */
export const createAuctionSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .min(3, 'Title must be at least 3 characters')
    .max(255, 'Title must be at most 255 characters')
    .trim(),
  description: z.string().max(2000, 'Description must be at most 2000 characters').trim().optional(),
  starting_price: z
    .number({ required_error: 'Starting price is required', invalid_type_error: 'Starting price must be a number' })
    .positive('Starting price must be greater than zero')
    .multipleOf(0.01, 'Starting price may have at most 2 decimal places'),
  /** Public Vercel Blob URL returned by POST /api/auctions/upload-image. Optional. */
  image_url: z.string().url('image_url must be a valid URL').optional().nullable(),
  /**
   * ISO 8601 datetime string for a future start. Null / absent = start immediately.
   * Must be at least 1 minute in the future if provided.
   */
  scheduled_start_at: z
    .string()
    .datetime({ message: 'scheduled_start_at must be a valid ISO 8601 datetime' })
    .refine(
      (v) => new Date(v) > new Date(Date.now() + 60_000),
      'Scheduled start time must be at least 1 minute in the future'
    )
    .optional()
    .nullable(),
})

/**
 * Schema for PATCH /api/auctions/[id] request body.
 * Both fields are optional — at least one must be provided (enforced via .refine).
 * Traces: FR-09.
 */
export const updateAuctionSchema = z
  .object({
    title: z
      .string()
      .min(3, 'Title must be at least 3 characters')
      .max(255, 'Title must be at most 255 characters')
      .trim()
      .optional(),
    description: z.string().max(2000, 'Description must be at most 2000 characters').trim().optional(),
  })
  .refine((data) => data.title !== undefined || data.description !== undefined, {
    message: 'At least one of title or description must be provided',
    path: ['_root'],
  })

// ─────────────────────────────────────────────────────────────────────────────
// Bid Schemas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schema for POST /api/auctions/[id]/bids request body.
 * Traces: FR-10, FR-11.
 */
export const placeBidSchema = z.object({
  amount: z
    .number({ required_error: 'Bid amount is required', invalid_type_error: 'Bid amount must be a number' })
    .positive('Bid amount must be greater than zero')
    .multipleOf(0.01, 'Bid amount may have at most 2 decimal places'),
})

// ─────────────────────────────────────────────────────────────────────────────
// Admin / Test Runner Schemas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schema for POST /api/admin/tests/run request body.
 * Traces: FR-34, FR-35.
 */
export const runTestsSchema = z.object({
  suite: z.enum(['unit', 'feature', 'all'], {
    required_error: 'suite is required',
    invalid_type_error: "suite must be one of 'unit', 'feature', or 'all'",
  }),
  mode: z.enum(['sandbox', 'live'], {
    required_error: 'mode is required',
    invalid_type_error: "mode must be 'sandbox' or 'live'",
  }),
})

/**
 * Schema for POST /api/admin/scripts/run request body.
 * Traces: FR-33.
 */
export const runScriptSchema = z.object({
  file: z
    .string({ required_error: 'file is required' })
    .min(1, 'file must not be empty')
    .regex(/^[\w.-]+$/, 'file must be a plain filename with no path separators'),
})

/**
 * Schema for POST /api/admin/db/reset request body.
 * Traces: FR-32, NFR-14.
 */
export const dbResetSchema = z.object({
  passphrase: z.string({ required_error: 'passphrase is required' }).min(1, 'passphrase must not be empty'),
})

// ─────────────────────────────────────────────────────────────────────────────
// Pagination helper (query-param level)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Coercion schema for URL search params that carry pagination.
 * Use with validate(paginationSchema, Object.fromEntries(searchParams)).
 */
export const paginationSchema = z.object({
  page: z.coerce
    .number()
    .int()
    .min(1)
    .default(PAGINATION.DEFAULT_PAGE),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION.MAX_LIMIT)
    .default(PAGINATION.DEFAULT_LIMIT),
})
