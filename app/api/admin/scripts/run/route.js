import { readdir, readFile } from 'fs/promises'
import path from 'path'
import { spawn } from 'child_process'
import { withAdmin } from '../../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError } from '../../../../../lib/response.js'
import { logAdminAction } from '../../../../../lib/services/auditService.js'
import { sql } from '../../../../../lib/db.js'
import { AUDIT_ACTION, AUDIT_OUTCOME } from '../../../../../lib/constants.js'

const SCRIPTS_DIR = path.join(process.cwd(), 'scripts')

/**
 * Executes a Node.js script as a child process and collects stdout/stderr.
 *
 * @param {string} filePath - Absolute path to the JS file.
 * @returns {Promise<{stdout: string, stderr: string, exitCode: number}>}
 */
function runNodeScript(filePath) {
  return new Promise((resolve) => {
    let stdout = ''
    let stderr = ''
    const child = spawn('node', [filePath], {
      env:   { ...process.env },
      timeout: 60_000,
    })
    child.stdout.on('data', (d) => { stdout += d.toString() })
    child.stderr.on('data', (d) => { stderr += d.toString() })
    child.on('close', (code) => resolve({ stdout, stderr, exitCode: code ?? 1 }))
    child.on('error', (err)  => resolve({ stdout, stderr: err.message, exitCode: 1 }))
  })
}

/**
 * POST /api/admin/scripts/run
 *
 * Executes a single script file from the /scripts directory.
 * - Path traversal is blocked — file must appear in the directory listing.
 * - SQL files are executed against the database via sql.unsafe().
 * - JS files are spawned as a Node.js child process.
 * - stdout/stderr/exit code are returned for display in the settings terminal pane.
 * - Writes an audit log entry on completion.
 * Traces to FR-33, FR-37.
 *
 * @param {Request} request - Body must contain { file: string }.
 * @returns {Response} 200 with execution results.
 */
async function handler(request) {
  const body = await request.json().catch(() => ({}))
  const { file } = body

  if (!file || typeof file !== 'string') {
    return jsonError('file is required', 'VALIDATION_ERROR', 400)
  }

  // Security: reject any path traversal attempts.
  if (file.includes('/') || file.includes('..') || file.includes('\\')) {
    return jsonError('Invalid file name — path traversal not permitted.', 'VALIDATION_ERROR', 400)
  }

  // Security: validate against the actual directory listing (allow-list).
  const entries = await readdir(SCRIPTS_DIR, { withFileTypes: true })
  const allowed = entries
    .filter((e) => e.isFile() && /\.(sql|js)$/.test(e.name))
    .map((e) => e.name)

  if (!allowed.includes(file)) {
    return jsonError('File not found in scripts directory.', 'NOT_FOUND', 400)
  }

  const filePath  = path.join(SCRIPTS_DIR, file)
  const type      = file.endsWith('.sql') ? 'sql' : 'js'
  const startedAt = Date.now()
  let   stdout    = ''
  let   stderr    = ''
  let   exitCode  = 0

  try {
    if (type === 'sql') {
      const sqlText = await readFile(filePath, 'utf8')
      // sql.unsafe() is intentional here — this is admin-only and the file
      // comes from the server filesystem, not user input.
      await sql.unsafe(sqlText)
      stdout = `SQL script executed successfully.`
    } else {
      const result = await runNodeScript(filePath)
      stdout   = result.stdout
      stderr   = result.stderr
      exitCode = result.exitCode
    }

    await logAdminAction({
      adminId: request.user.sub,
      action:  AUDIT_ACTION.RUN_SCRIPT,
      detail:  file,
      outcome: exitCode === 0 ? AUDIT_OUTCOME.SUCCESS : AUDIT_OUTCOME.FAILURE,
      errorMessage: exitCode !== 0 ? stderr.slice(0, 500) : null,
    })

    return jsonSuccess({
      file,
      type,
      exit_code:   exitCode,
      stdout,
      stderr,
      duration_ms: Date.now() - startedAt,
    })
  } catch (err) {
    await logAdminAction({
      adminId:      request.user.sub,
      action:       AUDIT_ACTION.RUN_SCRIPT,
      detail:       file,
      outcome:      AUDIT_OUTCOME.FAILURE,
      errorMessage: err.message,
    })
    return jsonError(`Script execution failed: ${err.message}`, 'INTERNAL_ERROR', 500)
  }
}

export const POST = withAdmin(handler)
