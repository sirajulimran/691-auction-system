/**
 * Unit tests for lib/services/authService.js
 *
 * All external dependencies (userService, hash, token) are mocked.
 * No database or network calls are made.
 *
 * @group unit
 * @traces FR-01, FR-02, FR-03, FR-05
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// --- mocks ---------------------------------------------------------------

vi.mock('../../lib/services/userService.js', () => ({
  createUser:     vi.fn(),
  getUserByEmail: vi.fn(),
  getUserById:    vi.fn(),
}))

vi.mock('../../lib/hash.js', () => ({
  hashPassword:    vi.fn(),
  comparePassword: vi.fn(),
}))

vi.mock('../../lib/token.js', () => ({
  signToken: vi.fn(),
}))

vi.mock('../../lib/env.js', () => ({
  validateEnv:   vi.fn(),
  getJwtSecret:  vi.fn(() => 'test-secret'),
  getJwtExpiry:  vi.fn(() => 86400),
  getDatabaseUrl: vi.fn(() => 'postgres://test'),
  isEnvSet:      vi.fn(() => true),
  getSmtpConfig: vi.fn(() => ({})),
  getPusherConfig: vi.fn(() => ({})),
  getCronSecret: vi.fn(() => 'test-cron'),
  getAdminResetPassphrase: vi.fn(() => 'test-passphrase'),
  getAppUrl: vi.fn(() => 'http://localhost:3000'),
}))

// --- import SUT after mocks -----------------------------------------------
import * as userService from '../../lib/services/userService.js'
import * as hash        from '../../lib/hash.js'
import * as token       from '../../lib/token.js'
import { AppError, ERROR_CODES } from '../../lib/errors.js'

// authService is imported after mocks so its module-level imports resolve
// to the mocked versions.
import { register, login, getMe } from '../../lib/services/authService.js'

// -------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks()
})

// =========================================================================
// register()
// =========================================================================
describe('register()', () => {
  it('creates user and returns user without password_hash', async () => {
    hash.hashPassword.mockResolvedValue('hashed-pw')
    userService.createUser.mockResolvedValue({
      id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
      is_active: true,
      created_at: new Date().toISOString(),
    })

    const result = await register({ name: 'Alice', email: 'alice@example.com', password: 'secret123' })

    expect(hash.hashPassword).toHaveBeenCalledWith('secret123')
    expect(userService.createUser).toHaveBeenCalledWith({
      name: 'Alice',
      email: 'alice@example.com',
      passwordHash: 'hashed-pw',
    })
    expect(result).not.toHaveProperty('password_hash')
    expect(result.email).toBe('alice@example.com')
  })

  it('propagates DUPLICATE_EMAIL AppError from createUser', async () => {
    hash.hashPassword.mockResolvedValue('hashed-pw')
    userService.createUser.mockRejectedValue(
      new AppError('Email already registered', ERROR_CODES.DUPLICATE_EMAIL, 409)
    )

    await expect(
      register({ name: 'Alice', email: 'alice@example.com', password: 'secret123' })
    ).rejects.toMatchObject({ code: ERROR_CODES.DUPLICATE_EMAIL })
  })
})

// =========================================================================
// login()
// =========================================================================
describe('login()', () => {
  const mockUser = {
    id:            'user-1',
    name:          'Alice',
    email:         'alice@example.com',
    role:          'user',
    password_hash: 'hashed-pw',
    is_active:     true,
    created_at:    new Date().toISOString(),
  }

  it('returns { user, token } on correct credentials', async () => {
    userService.getUserByEmail.mockResolvedValue(mockUser)
    hash.comparePassword.mockResolvedValue(true)
    token.signToken.mockReturnValue('jwt-token-abc')

    const result = await login({ email: 'alice@example.com', password: 'secret123' })

    expect(token.signToken).toHaveBeenCalled()
    expect(result.token).toBe('jwt-token-abc')
    expect(result.user).not.toHaveProperty('password_hash')
    expect(result.user.email).toBe('alice@example.com')
  })

  it('throws AUTH_INVALID when email does not exist', async () => {
    userService.getUserByEmail.mockResolvedValue(null)
    // comparePassword is still called with a dummy hash to prevent timing attack
    hash.comparePassword.mockResolvedValue(false)

    await expect(
      login({ email: 'nobody@example.com', password: 'wrong' })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID })
  })

  it('throws AUTH_INVALID when password is wrong', async () => {
    userService.getUserByEmail.mockResolvedValue(mockUser)
    hash.comparePassword.mockResolvedValue(false)

    await expect(
      login({ email: 'alice@example.com', password: 'wrong-password' })
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_INVALID })
  })

  it('does NOT reveal whether email exists (same error for both cases)', async () => {
    // Wrong email
    userService.getUserByEmail.mockResolvedValue(null)
    hash.comparePassword.mockResolvedValue(false)
    const err1 = await login({ email: 'nobody@example.com', password: 'x' }).catch((e) => e)

    // Wrong password
    userService.getUserByEmail.mockResolvedValue(mockUser)
    hash.comparePassword.mockResolvedValue(false)
    const err2 = await login({ email: 'alice@example.com', password: 'x' }).catch((e) => e)

    expect(err1.code).toBe(err2.code)
    expect(err1.message).toBe(err2.message)
  })
})

// =========================================================================
// getMe()
// =========================================================================
describe('getMe()', () => {
  it('returns user object without password_hash', async () => {
    userService.getUserById.mockResolvedValue({
      id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'user',
      is_active: true,
      created_at: new Date().toISOString(),
    })

    const result = await getMe('user-1')

    expect(userService.getUserById).toHaveBeenCalledWith('user-1')
    expect(result.id).toBe('user-1')
    expect(result).not.toHaveProperty('password_hash')
  })

  it('propagates NOT_FOUND AppError when user does not exist', async () => {
    userService.getUserById.mockRejectedValue(
      new AppError('User not found', ERROR_CODES.NOT_FOUND, 404)
    )

    await expect(getMe('nonexistent-id')).rejects.toMatchObject({
      code: ERROR_CODES.NOT_FOUND,
    })
  })
})
