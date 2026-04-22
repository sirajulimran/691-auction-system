import { withAdmin } from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError } from '../../../../../lib/response.js'
import { runMigrations } from '../../../../../lib/migrations.js'
import { logAdminAction } from '../../../../../lib/services/auditService.js'
import { AUDIT_ACTION, AUDIT_OUTCOME } from '../../../../../lib/constants.js'

/**
 * POST /api/admin/db/migrate
 *
 * Runs all pending SQL migration files in numerical order.
 * Each file executes within its own BEGIN / COMMIT transaction.
 * On failure the current migration is rolled back and execution stops —
 * already-applied migrations are never re-run (idempotent via schema_migrations).
 * Writes an audit log entry on both success and failure.
 * Traces to FR-31, FR-37.
 *
 * @param {Request} request - Incoming request (must carry admin JWT).
 * @returns {Response} 200 with per-file results on success, 500 on failure.
 */
async function handler(request) {
  const startedAt = Date.now()
  let results     = []
  let outcome     = AUDIT_OUTCOME.SUCCESS
  let errorMsg    = null

  try {
    results = await runMigrations()
  } catch (err) {
    outcome  = AUDIT_OUTCOME.FAILURE
    errorMsg = err.message
    await logAdminAction({
      adminId: request.user.sub,
      action:  AUDIT_ACTION.MIGRATE,
      detail:  `Migration failed: ${errorMsg}`,
      outcome: AUDIT_OUTCOME.FAILURE,
      errorMessage: errorMsg,
    })
    return jsonError('Migration failed — see detail for the failing file.', 'MIGRATION_FAILED', 500)
  }

  const ran = results.filter((r) => r.status === 'applied').length

  await logAdminAction({
    adminId: request.user.sub,
    action:  AUDIT_ACTION.MIGRATE,
    detail:  `${ran} migration(s) applied`,
    outcome: AUDIT_OUTCOME.SUCCESS,
  })

  return jsonSuccess(
    { ran, results, duration_ms: Date.now() - startedAt },
    ran > 0 ? `${ran} migration(s) applied` : 'No pending migrations'
  )
}

export const POST = withAdmin(handler)
