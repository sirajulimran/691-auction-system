import { sql } from '../db.js'
import { AUDIT_ACTION, AUDIT_OUTCOME } from '../constants.js'

/**
 * Writes a single admin audit log entry to the admin_audit_log table.
 * This is a fire-and-best-effort write — exceptions are caught and logged
 * to stderr rather than thrown, so a logging failure never breaks an admin
 * operation. (FR-37)
 *
 * @param {object} params
 * @param {string}      params.adminId      - UUID of the admin who performed the action.
 * @param {string}      params.action       - One of AUDIT_ACTION constants.
 * @param {string}      [params.detail]     - Human-readable description of the operation.
 * @param {string}      params.outcome      - One of AUDIT_OUTCOME constants.
 * @param {string|null} [params.errorMessage] - Error message on failure; null on success.
 * @returns {Promise<object|null>} The inserted row, or null if the insert failed silently.
 */
export async function logAdminAction({
  adminId,
  action,
  detail = null,
  outcome,
  errorMessage = null,
}) {
  try {
    const rows = await sql`
      INSERT INTO admin_audit_log (admin_id, action, detail, outcome, error_message)
      VALUES (${adminId}, ${action}, ${detail}, ${outcome}, ${errorMessage})
      RETURNING *
    `
    return rows[0]
  } catch (err) {
    // Do not propagate — audit logging must never break a primary operation.
    console.error('[auditService] Failed to write audit log entry:', err.message)
    return null
  }
}

/**
 * Returns a paginated list of admin audit log entries, optionally filtered
 * by action type. Ordered by created_at DESC (newest first).
 *
 * @param {object} params
 * @param {number}      [params.page]   - Page number (1-based). Default 1.
 * @param {number}      [params.limit]  - Results per page. Default 20.
 * @param {string|null} [params.action] - Optional action type filter (AUDIT_ACTION.*).
 * @returns {Promise<{rows: object[], total: number}>}
 */
export async function listAuditLog({ page = 1, limit = 20, action = null }) {
  const offset = (page - 1) * limit

  const [rows, countRows] = await Promise.all([
    action
      ? sql`
          SELECT a.*, u.name AS admin_name, u.email AS admin_email
          FROM admin_audit_log a
          LEFT JOIN users u ON u.id = a.admin_id
          WHERE a.action = ${action}
          ORDER BY a.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : sql`
          SELECT a.*, u.name AS admin_name, u.email AS admin_email
          FROM admin_audit_log a
          LEFT JOIN users u ON u.id = a.admin_id
          ORDER BY a.created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `,
    action
      ? sql`SELECT COUNT(*)::int AS total FROM admin_audit_log WHERE action = ${action}`
      : sql`SELECT COUNT(*)::int AS total FROM admin_audit_log`,
  ])

  return { rows, total: countRows[0].total }
}

// Re-export constants so callers don't need two imports
export { AUDIT_ACTION, AUDIT_OUTCOME }
