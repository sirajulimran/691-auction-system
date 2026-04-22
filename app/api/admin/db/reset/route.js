import crypto from 'crypto'
import { withAdmin } from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError } from '../../../../../lib/response.js'
import { runMigrations } from '../../../../../lib/migrations.js'
import { logAdminAction } from '../../../../../lib/services/auditService.js'
import { sql } from '../../../../../lib/db.js'
import { AUDIT_ACTION, AUDIT_OUTCOME } from '../../../../../lib/constants.js'

/**
 * Tables to drop in reverse dependency order (FK constraints).
 * schema_migrations is dropped last so we can re-apply from scratch.
 */
const DROP_ORDER = [
  'admin_audit_log',
  'email_log',
  'bids',
  'auctions',
  'users',
  'schema_migrations',
]

/**
 * POST /api/admin/db/reset
 *
 * DESTRUCTIVE. Drops all application tables and re-applies all migrations.
 * Requires a passphrase field matching the ADMIN_RESET_PASSPHRASE env var
 * — compared with crypto.timingSafeEqual to prevent timing attacks (NFR-14).
 * Writes an audit log entry on both success and failure.
 * Traces to FR-32, NFR-14, FR-37.
 *
 * @param {Request} request - Incoming request body must contain { passphrase }.
 * @returns {Response} 200 on success, 403 on passphrase mismatch, 500 on failure.
 */
async function handler(request) {
  const body = await request.json().catch(() => ({}))
  const { passphrase } = body

  // Constant-time passphrase comparison — prevents timing-based discovery (NFR-14).
  const expected = process.env.ADMIN_RESET_PASSPHRASE ?? ''
  let passphraseValid = false
  try {
    const a = Buffer.from(passphrase  ?? '', 'utf8')
    const b = Buffer.from(expected,           'utf8')
    passphraseValid =
      a.length === b.length && crypto.timingSafeEqual(a, b)
  } catch {
    passphraseValid = false
  }

  if (!passphraseValid) {
    await logAdminAction({
      adminId:      request.user.sub,
      action:       AUDIT_ACTION.DB_RESET,
      detail:       'Reset attempt rejected — incorrect passphrase',
      outcome:      AUDIT_OUTCOME.FAILURE,
      errorMessage: 'Passphrase mismatch',
    })
    return jsonError('Invalid passphrase — database reset rejected.', 'FORBIDDEN', 403)
  }

  const startedAt = Date.now()

  try {
    // Drop tables one by one — CASCADE handles any remaining FK dependencies.
    for (const table of DROP_ORDER) {
      await sql`DROP TABLE IF EXISTS ${sql(table)} CASCADE`
    }

    // Re-apply all migrations from scratch.
    const results       = await runMigrations()
    const migrationsRan = results.filter((r) => r.status === 'applied').length

    await logAdminAction({
      adminId: request.user.sub,
      action:  AUDIT_ACTION.DB_RESET,
      detail:  `Dropped ${DROP_ORDER.length} tables, re-applied ${migrationsRan} migrations`,
      outcome: AUDIT_OUTCOME.SUCCESS,
    })

    return jsonSuccess(
      {
        dropped_tables:     DROP_ORDER.length,
        migrations_applied: migrationsRan,
        duration_ms:        Date.now() - startedAt,
      },
      'Database reset and re-migrated successfully'
    )
  } catch (err) {
    await logAdminAction({
      adminId:      request.user.sub,
      action:       AUDIT_ACTION.DB_RESET,
      detail:       'Reset failed mid-execution — manual inspection required',
      outcome:      AUDIT_OUTCOME.FAILURE,
      errorMessage: err.message,
    })
    return jsonError(`Reset failed: ${err.message}`, 'INTERNAL_ERROR', 500)
  }
}

export const POST = withAdmin(handler)
