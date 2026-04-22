import { NextResponse } from 'next/server'
import { sql } from '../../../../lib/db.js'
import { withSetupToken } from '../../../../lib/withSetupToken.js'
import { validate, registerSchema } from '../../../../lib/validate.js'
import { hashPassword } from '../../../../lib/hash.js'
import { signToken } from '../../../../lib/token.js'
import { jsonError } from '../../../../lib/response.js'
import { ROLES, TOKEN_COOKIE_NAME } from '../../../../lib/constants.js'
import { getJwtExpiry } from '../../../../lib/env.js'

/**
 * POST /api/setup/create-admin
 *
 * Setup-token gated. Creates the first admin user with role='admin'.
 * Accepts { name, email, password } in body (validated by registerSchema).
 * On success: signs a full JWT, sets it as httpOnly cookie, returns
 * { redirectTo: '/backoffice' } so the client can navigate immediately.
 * Returns 409 SETUP_ALREADY_COMPLETE if an admin already exists.
 *
 * @returns {Response} 200 { redirectTo } | 409 | 422
 */
async function handler(request) {
  // Guard — ensure no admin exists yet
  try {
    const adminResult = await sql`
      SELECT EXISTS (
        SELECT 1 FROM users WHERE role = 'admin' LIMIT 1
      ) AS exists
    `
    if (adminResult[0]?.exists === true) {
      return jsonError('An admin already exists. Setup is complete.', 'SETUP_ALREADY_COMPLETE', 409)
    }
  } catch (err) {
    return jsonError(`Database error: ${err.message}`, 'SERVER_ERROR', 500)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return jsonError('Request body must be JSON.', 'VALIDATION_ERROR', 400)
  }

  const validation = validate(registerSchema, body)
  if (!validation.ok) {
    return jsonError('Validation failed.', 'VALIDATION_ERROR', 422, { fields: validation.errors })
  }

  const { name, email, password } = validation.data

  // Hash password and insert admin user
  let user
  try {
    const passwordHash = await hashPassword(password)
    const rows = await sql`
      INSERT INTO users (email, password_hash, name, role)
      VALUES (${email}, ${passwordHash}, ${name}, ${ROLES.ADMIN})
      RETURNING id, email, name, role, created_at
    `
    user = rows[0]
  } catch (err) {
    if (err.message?.includes('unique') || err.message?.includes('duplicate')) {
      return jsonError('That email is already registered.', 'DUPLICATE_EMAIL', 409)
    }
    return jsonError(`Failed to create admin: ${err.message}`, 'SERVER_ERROR', 500)
  }

  // Sign full JWT — same structure as the login route
  const token = signToken({
    sub:   user.id,
    email: user.email,
    role:  user.role,
    name:  user.name,
  })

  // Set httpOnly cookie — same as login route
  const isProd = process.env.NODE_ENV === 'production'
  const maxAge = getJwtExpiry()
    ? parseInt(getJwtExpiry(), 10) || 86400
    : 86400

  const response = NextResponse.json({
    success: true,
    data: { redirectTo: '/backoffice', user: { id: user.id, email: user.email, name: user.name, role: user.role } },
    message: 'Admin created. Redirecting to backoffice.',
    timestamp: new Date().toISOString(),
  })

  response.cookies.set(TOKEN_COOKIE_NAME, token, {
    httpOnly: true,
    secure:   isProd,
    sameSite: 'lax',
    maxAge,
    path:     '/',
  })

  return response
}

export const POST = withSetupToken(handler)
