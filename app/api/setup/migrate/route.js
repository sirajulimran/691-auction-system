import { sql } from '../../../../lib/db.js'
import { runMigrations } from '../../../../lib/migrations.js'
import { jsonSuccess, jsonError } from '../../../../lib/response.js'
import { withSetupToken } from '../../../../lib/withSetupToken.js'

/**
 * POST /api/setup/migrate
 *
 * Setup-token gated. Runs all pending migration files via runMigrations().
 * Returns per-file results.
 * If migrations are already fully applied: returns 409 SETUP_ALREADY_COMPLETE.
 *
 * @returns {Response} 200 { ran, results } | 409 | 500
 */
async function handler() {
  // Guard — if schema_migrations already exists and has entries, nothing to do
  try {
    const existsResult = await sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public'
        AND   table_name   = 'schema_migrations'
      ) AS exists
    `
    const tableExists = existsResult[0]?.exists === true

    if (tableExists) {
      const countResult = await sql`SELECT COUNT(*)::int AS count FROM schema_migrations`
      const count = countResult[0]?.count ?? 0
      if (count > 0) {
        // Check if there are still pending migrations
        const { getPending } = await import('../../../../lib/migrations.js')
        const pending = await getPending()
        if (pending.length === 0) {
          return jsonError('Migrations already complete.', 'SETUP_ALREADY_COMPLETE', 409)
        }
      }
    }
  } catch {
    // schema_migrations doesn't exist yet — proceed
  }

  let results
  try {
    results = await runMigrations()
  } catch (err) {
    return jsonError(
      `Migration failed: ${err.message}`,
      'SERVER_ERROR',
      500
    )
  }

  // Check if any individual migration failed
  const failed = results.find((r) => r.status === 'failed')
  if (failed) {
    return jsonError(
      `Migration failed on ${failed.file}: ${failed.error}`,
      'MIGRATION_FAILED',
      500
    )
  }

  const ran = results.filter((r) => r.status === 'applied').length
  return jsonSuccess(
    { ran, results },
    ran > 0 ? `${ran} migration(s) applied successfully.` : 'No pending migrations.'
  )
}

export const POST = withSetupToken(handler)
