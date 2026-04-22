import { sql } from '../../../../lib/db.js'
import { jsonSuccess } from '../../../../lib/response.js'

/**
 * GET /api/setup/status
 *
 * Public endpoint — no auth required.
 * Returns { needed: true } when EITHER:
 *   (a) the schema_migrations table does not exist yet, OR
 *   (b) no admin user exists.
 * Returns { needed: false } only when both conditions are satisfied.
 *
 * The landing page polls this on mount to decide whether to show
 * the Bootstrap Setup Wizard modal (FR-38).
 *
 * @returns {Response} 200 { needed: boolean }
 */
export async function GET() {
  try {
    // Check schema_migrations table exists
    const migResult = await sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public'
        AND   table_name   = 'schema_migrations'
      ) AS exists
    `
    const migrationsExist = migResult[0]?.exists === true

    if (!migrationsExist) {
      return jsonSuccess({ needed: true, reason: 'no_migrations' })
    }

    // Check at least one admin user exists
    const adminResult = await sql`
      SELECT EXISTS (
        SELECT 1 FROM users
        WHERE role = 'admin'
        LIMIT 1
      ) AS exists
    `
    const adminExists = adminResult[0]?.exists === true

    if (!adminExists) {
      return jsonSuccess({ needed: true, reason: 'no_admin' })
    }

    return jsonSuccess({ needed: false })
  } catch {
    // If we get a DB error (e.g. no connection), assume setup is needed
    return jsonSuccess({ needed: true, reason: 'db_error' })
  }
}
