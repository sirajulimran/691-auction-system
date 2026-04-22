import { hashPassword, comparePassword } from '../hash.js'
import { signToken } from '../token.js'
import { createUser, getUserByEmail, getUserById } from './userService.js'
import { AppError, ERROR_CODES } from '../errors.js'

/**
 * Registers a new user account.
 *
 * @description Validates that the email is not already taken, hashes the
 * plain-text password, persists the new user record, and returns the
 * created user object (password_hash excluded).
 *
 * @param {object} params
 * @param {string} params.email    - The user's email address.
 * @param {string} params.password - Plain-text password (will be hashed).
 * @param {string} params.name     - The user's display name.
 * @returns {Promise<object>} The newly created user row (no password_hash).
 * @throws {AppError} DUPLICATE_EMAIL (409) if the email is already registered.
 */
export async function register({ email, password, name }) {
  const passwordHash = await hashPassword(password)
  const user = await createUser({ email, passwordHash, name })
  return user
}

/**
 * Authenticates a user with email and password.
 *
 * @description Looks up the user by email, compares the supplied plain-text
 * password against the stored hash, and on success signs a JWT containing
 * the user's id, email, role, and name as claims.
 *
 * @param {object} params
 * @param {string} params.email    - The user's email address.
 * @param {string} params.password - Plain-text password to verify.
 * @returns {Promise<{user: object, token: string}>} The user object (no
 *   password_hash) and a signed JWT string.
 * @throws {AppError} AUTH_INVALID (401) if email not found or password wrong.
 * @throws {AppError} FORBIDDEN (403) if the account has been deactivated.
 */
export async function login({ email, password }) {
  // getUserByEmail includes password_hash — only function that does
  const userWithHash = await getUserByEmail(email)

  if (!userWithHash) {
    // Do not reveal whether the email exists — always say credentials invalid
    throw new AppError('Invalid email or password.', ERROR_CODES.AUTH_INVALID, 401)
  }

  if (!userWithHash.is_active) {
    throw new AppError(
      'This account has been deactivated.',
      ERROR_CODES.FORBIDDEN,
      403,
    )
  }

  const passwordMatch = await comparePassword(password, userWithHash.password_hash)

  if (!passwordMatch) {
    throw new AppError('Invalid email or password.', ERROR_CODES.AUTH_INVALID, 401)
  }

  // Strip password_hash before returning
  const { password_hash, ...user } = userWithHash

  const token = signToken({
    sub:   user.id,
    email: user.email,
    role:  user.role,
    name:  user.name,
  })

  return { user, token }
}

/**
 * Retrieves the currently authenticated user by their ID.
 *
 * @description Used by the GET /api/auth/me endpoint after the JWT has
 * already been verified by withAuth(). Returns the user record with
 * password_hash excluded.
 *
 * @param {string} userId - The UUID of the authenticated user (from JWT sub claim).
 * @returns {Promise<object>} The user row (no password_hash).
 * @throws {AppError} NOT_FOUND (404) if no user exists for the given id.
 */
export async function getMe(userId) {
  return getUserById(userId)
}
