/**
 * Unit tests for lib/hash.js
 *
 * Uses real bcryptjs — no mocks. These verify the contract:
 * hashPassword() always produces a string different from the input,
 * and comparePassword() correctly validates it.
 *
 * @group unit
 * @traces NFR-07
 */
import { describe, it, expect } from 'vitest'
import { hashPassword, comparePassword } from '../../lib/hash.js'

describe('hashPassword()', () => {
  it('returns a string', async () => {
    const result = await hashPassword('my-password')
    expect(typeof result).toBe('string')
  })

  it('returns a value different from the input', async () => {
    const result = await hashPassword('my-password')
    expect(result).not.toBe('my-password')
  })

  it('produces different hashes for the same input (salt randomness)', async () => {
    const h1 = await hashPassword('same-password')
    const h2 = await hashPassword('same-password')
    expect(h1).not.toBe(h2)
  })

  it('produces a bcrypt hash (starts with $2a$ or $2b$)', async () => {
    const result = await hashPassword('my-password')
    // bcryptjs produces $2a$, native bcrypt produces $2b$ — both are valid bcrypt.
    expect(result.startsWith('$2a$') || result.startsWith('$2b$')).toBe(true)
  })
})

describe('comparePassword()', () => {
  it('returns true for the correct password', async () => {
    const hash = await hashPassword('correct-password')
    const result = await comparePassword('correct-password', hash)
    expect(result).toBe(true)
  })

  it('returns false for the wrong password', async () => {
    const hash = await hashPassword('correct-password')
    const result = await comparePassword('wrong-password', hash)
    expect(result).toBe(false)
  })

  it('returns false for an empty string', async () => {
    const hash = await hashPassword('correct-password')
    const result = await comparePassword('', hash)
    expect(result).toBe(false)
  })

  it('returns false for a plaintext match of the hash string (never equal)', async () => {
    const hash = await hashPassword('my-password')
    // Passing the hash itself as the plaintext should not match
    const result = await comparePassword(hash, hash)
    expect(result).toBe(false)
  })
})
