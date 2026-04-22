import { readdir } from 'fs/promises'
import path from 'path'
import { withAdmin } from '../../../../lib/withAdmin.js'
import { jsonSuccess, jsonError } from '../../../../lib/response.js'

/**
 * Absolute path to the /scripts directory.
 * process.cwd() resolves to the project root in Next.js.
 */
const SCRIPTS_DIR = path.join(process.cwd(), 'scripts')

/**
 * GET /api/admin/scripts
 *
 * Lists all script files directly inside the /scripts directory.
 * Only .sql and .js files are returned — no subdirectories.
 * This list also acts as the security allow-list for POST /api/admin/scripts/run.
 * Traces to FR-33.
 *
 * @param {Request} request - Incoming request (must carry admin JWT).
 * @returns {Response} 200 with scripts array.
 */
async function handler(request) {
  try {
    const entries = await readdir(SCRIPTS_DIR, { withFileTypes: true })
    const scripts = entries
      .filter((e) => e.isFile() && /\.(sql|js)$/.test(e.name))
      .map((e) => ({
        file:        e.name,
        type:        e.name.endsWith('.sql') ? 'sql' : 'js',
      }))
      .sort((a, b) => a.file.localeCompare(b.file))

    return jsonSuccess({ scripts, count: scripts.length })
  } catch (err) {
    return jsonError(`Could not read scripts directory: ${err.message}`, 'INTERNAL_ERROR', 500)
  }
}

export const GET = withAdmin(handler)
