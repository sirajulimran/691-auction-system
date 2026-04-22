/**
 * @fileoverview Password hashing utilities using bcryptjs.
 *
 * Uses `bcryptjs` (pure JS implementation) rather than `bcrypt`
 * (native addon) for Vercel serverless compatibility.
 * saltRounds=12 is the minimum recommended value for user-facing
 * authentication as of 2026.
 *
 * NFR-07: All passwords must be hashed before storage.
 * These functions are used exclusively by authService.js.
 */

import bcrypt from 'bcryptjs'

/** Number of bcrypt salt rounds. Higher = slower = more secure. */
const SALT_ROUNDS = 12

/**
 * Hashes a plaintext password using bcrypt.
 *
 * @param {string} plaintext - The raw password string from the client.
 * @returns {Promise<string>} The bcrypt hash string. Store this in the database.
 *
 * @example
 * const hash = await hashPassword('mySecret123')
 */
export async function hashPassword(plaintext) {
  return bcrypt.hash(plaintext, SALT_ROUNDS)
}

/**
 * Compares a plaintext password against a stored bcrypt hash.
 * Uses bcrypt's timing-safe compare — do not use === for this purpose.
 *
 * @param {string} plaintext - The raw password string from the login request.
 * @param {string} hash      - The bcrypt hash retrieved from the database.
 * @returns {Promise<boolean>} True if the password matches, false otherwise.
 *
 * @example
 * const isValid = await comparePassword('mySecret123', storedHash)
 * if (!isValid) throw new AppError('Invalid credentials', AUTH_INVALID, 401)
 */
export async function comparePassword(plaintext, hash) {
  return bcrypt.compare(plaintext, hash)
}
