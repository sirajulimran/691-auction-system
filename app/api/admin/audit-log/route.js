import { withAdmin } from '../../../../lib/withAdmin.js'
import { jsonSuccess } from '../../../../lib/response.js'
import { listAuditLog } from '../../../../lib/services/auditService.js'
import { parsePagination } from '../../../../lib/paginate.js'
import { AUDIT_ACTION } from '../../../../lib/constants.js'

/**
 * GET /api/admin/audit-log
 *
 * Returns a paginated list of admin audit log entries.
 * Supports optional ?action= filter (must be a valid AUDIT_ACTION value).
 * Traces to FR-37.
 *
 * @param {Request} request - Incoming request (must carry admin JWT).
 * @returns {Response} 200 with paginated audit log entries.
 */
async function handler(request) {
  const { searchParams } = new URL(request.url)
  const { page, limit }  = parsePagination(searchParams)

  // Validate optional action filter against known action constants.
  const actionParam = searchParams.get('action')
  const validActions = Object.values(AUDIT_ACTION)
  const action = actionParam && validActions.includes(actionParam)
    ? actionParam
    : null

  const result = await listAuditLog({ page, limit, action })

  return jsonSuccess(result)
}

export const GET = withAdmin(handler)
