import { withAdmin } from '../../../../../lib/withAdmin.js'
import { jsonSuccess } from '../../../../../lib/response.js'
import { getMigrationStatus } from '../../../../../lib/migrations.js'
import { neon } from '@neondatabase/serverless'
import { sql } from '../../../../../lib/db.js'

/**
 * tableName comes exclusively from the APP_TABLES constant below — never from
 * user input — so direct string interpolation into SQL is safe here.
 * This runs server-side only (Node.js API route, not Edge middleware).
 */
function rawCount(tableName) {
  const client = neon(process.env.DATABASE_URL)
  return client(`SELECT COUNT(*)::int AS count FROM "${tableName}"`)
}

/** Known application tables in dependency order. */
const APP_TABLES = [
  'schema_migrations',
  'users',
  'auctions',
  'bids',
  'email_log',
  'admin_audit_log',
]

/**
 * GET /api/admin/db/status
 *
 * Returns migration status (applied / pending per file) and live table stats
 * (existence + row count) for each known application table.
 * Traces to FR-30.
 *
 * @param {Request} request - Incoming request (must carry admin JWT).
 * @returns {Response} 200 with migrations array and tables array.
 */
async function handler(request) {
  // Migration status from lib/migrations
  const migrations = await getMigrationStatus()

  // Table existence + row counts via information_schema (safe, no sql injection)
  const tableResults = await Promise.all(
    APP_TABLES.map(async (tableName) => {
      try {
        const existsRows = await sql`
          SELECT EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public'
            AND   table_name   = ${tableName}
          ) AS exists
        `
        const exists = existsRows[0]?.exists === true

        if (!exists) {
          return { name: tableName, exists: false, rows: null }
        }

        // Direct COUNT(*) — accurate, not an estimate. Safe because tableName
        // is from our own APP_TABLES constant, never user-supplied input.
        const countRows = await rawCount(tableName)
        return { name: tableName, exists: true, rows: countRows[0]?.count ?? 0 }
      } catch {
        return { name: tableName, exists: false, rows: null }
      }
    })
  )

  return jsonSuccess({ migrations, tables: tableResults })
}

export const GET = withAdmin(handler)
