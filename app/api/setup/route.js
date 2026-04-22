import { NextResponse } from 'next/server'
import { getJwtSecret, getCronSecret } from '../../../lib/env.js'
import { runMigrations, listMigrations, getMigrationStatus } from '../../../lib/migrations.js'
import { sql } from '../../../lib/db.js'

/**
 * GET /api/setup
 *
 * Returns the current bootstrap status of the database without any auth.
 * Used by the /setup page to decide whether to show the migration form
 * or redirect to /backoffice/settings.
 *
 * Returns { bootstrapped: bool, migrationCount: number }
 */
export async function GET() {
  try {
    // Try to query schema_migrations — if it throws, DB is not bootstrapped.
    const rows = await sql`
      SELECT COUNT(*) AS count FROM schema_migrations
    `
    const count = parseInt(rows[0]?.count ?? '0', 10)
    const all = await listMigrations()
    return NextResponse.json({
      success: true,
      data: {
        bootstrapped: count > 0,
        appliedCount: count,
        totalCount: all.length,
        pendingCount: all.length - count,
      },
    })
  } catch {
    return NextResponse.json({
      success: true,
      data: {
        bootstrapped: false,
        appliedCount: 0,
        totalCount: 0,
        pendingCount: 0,
      },
    })
  }
}

/**
 * POST /api/setup
 *
 * Bootstrap endpoint — runs all pending migrations.
 * Gated by a passphrase that must match either JWT_SECRET or CRON_SECRET.
 * This endpoint is intentionally public (no JWT required) because it must
 * be callable before any users exist in the database.
 *
 * Once all migrations are applied this endpoint becomes a no-op
 * (returns 200 with status "already_bootstrapped").
 *
 * Body: { passphrase: string }
 */
export async function POST(req) {
  try {
    const body = await req.json()
    const { passphrase } = body ?? {}

    if (!passphrase || typeof passphrase !== 'string' || passphrase.trim() === '') {
      return NextResponse.json(
        { success: false, error: { code: 'MISSING_PASSPHRASE', message: 'Passphrase is required.' } },
        { status: 400 }
      )
    }

    const jwtSecret   = getJwtSecret()
    const cronSecret  = getCronSecret()

    const isValid =
      passphrase === jwtSecret ||
      (cronSecret && passphrase === cronSecret)

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: { code: 'INVALID_PASSPHRASE', message: 'Invalid passphrase. Use your JWT_SECRET or CRON_SECRET value.' } },
        { status: 401 }
      )
    }

    // Run all pending migrations.
    const results = await runMigrations()

    // Check if there was a failure.
    const failed = results.find((r) => r.status === 'failed')
    if (failed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'MIGRATION_FAILED',
            message: `Migration failed: ${failed.file}`,
            detail: failed.error,
          },
          data: { results },
        },
        { status: 500 }
      )
    }

    // Fetch updated status.
    let status = []
    try {
      status = await getMigrationStatus()
    } catch {
      // non-fatal
    }

    return NextResponse.json({
      success: true,
      data: {
        ran: results.length,
        results,
        status,
        message:
          results.length === 0
            ? 'Database already fully migrated. Nothing to do.'
            : `${results.length} migration(s) applied successfully.`,
      },
    })
  } catch (err) {
    return NextResponse.json(
      { success: false, error: { code: 'SERVER_ERROR', message: err?.message ?? 'Unexpected error.' } },
      { status: 500 }
    )
  }
}
