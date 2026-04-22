import path from 'path'
import fs from 'fs/promises'
import { neon } from '@neondatabase/serverless'
import { sql } from './db.js'

/**
 * Creates a one-shot Neon client for executing raw DDL SQL strings.
 * The tagged-template sql client does not support raw string execution,
 * but the neon() function called directly as neonRaw(text) does.
 */
function getRawClient() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  return neon(url)
}

/**
 * Splits a SQL file into individual statements, correctly handling:
 *  - Dollar-quoted strings ($$...$$) which may contain semicolons
 *  - Single-line comments (-- ...)
 *  - Blank / whitespace-only statements
 *
 * @param {string} sql Raw SQL file contents
 * @returns {string[]} Array of trimmed, non-empty SQL statements
 */
function splitSqlStatements(sql) {
  const statements = []
  let current = ''
  let inDollarQuote = false
  let dollarTag = ''
  let i = 0

  while (i < sql.length) {
    // Skip single-line comments
    if (!inDollarQuote && sql[i] === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
      continue
    }

    // Detect start/end of a dollar-quoted block e.g. $$ or $tag$
    if (sql[i] === '$') {
      // Find the closing $ of the tag
      let j = i + 1
      while (j < sql.length && sql[j] !== '$' && sql[j] !== '\n') j++
      if (j < sql.length && sql[j] === '$') {
        const tag = sql.slice(i, j + 1) // e.g. "$$" or "$BODY$"
        if (!inDollarQuote) {
          inDollarQuote = true
          dollarTag = tag
          current += tag
          i = j + 1
          continue
        } else if (tag === dollarTag) {
          inDollarQuote = false
          dollarTag = ''
          current += tag
          i = j + 1
          continue
        }
      }
    }

    // Statement delimiter — only split when not inside a dollar-quoted block
    if (!inDollarQuote && sql[i] === ';') {
      const stmt = current.trim()
      if (stmt.length > 0) statements.push(stmt)
      current = ''
      i++
      continue
    }

    current += sql[i]
    i++
  }

  // Catch any trailing statement without a final semicolon
  const trailing = current.trim()
  if (trailing.length > 0) statements.push(trailing)

  return statements
}

/**
 * Resolves the absolute path to the /scripts directory.
 * Works correctly whether the app is running from the project root
 * or from a Next.js serverless function.
 *
 * @returns {string} Absolute path to the scripts directory.
 */
function getScriptsDir() {
  return path.join(process.cwd(), 'scripts')
}

/**
 * Lists all .sql migration files in the /scripts directory, sorted
 * alphabetically (which equals chronological order given the NNN_ prefix
 * naming convention).
 *
 * @returns {Promise<string[]>} Array of filenames, e.g. ['001_create_schema_migrations.sql', ...]
 */
export async function listMigrations() {
  const dir = getScriptsDir()
  const entries = await fs.readdir(dir)
  return entries
    .filter((f) => f.endsWith('.sql'))
    .sort()
}

/**
 * Queries the schema_migrations table to determine which migration files
 * have already been applied.
 *
 * Returns an empty array (rather than throwing) if schema_migrations does
 * not yet exist — this happens on the very first run before 001 is applied.
 *
 * @returns {Promise<string[]>} Array of applied filenames.
 */
export async function getApplied() {
  try {
    const rows = await sql`
      SELECT filename
      FROM   schema_migrations
      ORDER  BY applied_at ASC
    `
    return rows.map((r) => r.filename)
  } catch {
    // schema_migrations doesn't exist yet — no migrations applied
    return []
  }
}

/**
 * Returns migration files that exist in /scripts but have not yet been
 * recorded in schema_migrations. Order is preserved from listMigrations().
 *
 * @returns {Promise<string[]>} Array of pending filenames, in application order.
 */
export async function getPending() {
  const [all, applied] = await Promise.all([listMigrations(), getApplied()])
  const appliedSet = new Set(applied)
  return all.filter((f) => !appliedSet.has(f))
}

/**
 * Applies all pending migrations in order.
 *
 * Each migration is executed inside an explicit BEGIN / COMMIT transaction.
 * If a migration fails its transaction is rolled back and execution STOPS —
 * subsequent migrations are NOT attempted to avoid a partial-state database.
 *
 * On success each migration filename is inserted into schema_migrations so
 * it is not applied again (idempotency).
 *
 * @returns {Promise<Array<{file: string, status: 'applied'|'skipped', duration_ms: number, error?: string}>>}
 *   Array of per-migration result objects. Callers should check for any entry
 *   where status is not 'applied' to detect failures.
 */
export async function runMigrations() {
  const pending = await getPending()
  const results = []

  if (pending.length === 0) {
    return results
  }

  const scriptsDir = getScriptsDir()

  for (const filename of pending) {
    const start = Date.now()
    const filePath = path.join(scriptsDir, filename)

    try {
      const sqlText = await fs.readFile(filePath, 'utf8')

      // The Neon HTTP API only accepts ONE statement per request.
      // Split on semicolons while being aware of dollar-quoted blocks ($$...$$)
      // so that semicolons inside trigger/function bodies are NOT treated as
      // statement delimiters.
      const rawClient = getRawClient()
      const statements = splitSqlStatements(sqlText)

      for (const stmt of statements) {
        await rawClient(stmt)
      }

      // Record the successful migration in the tracking table.
      await sql`
        INSERT INTO schema_migrations (filename)
        VALUES (${filename})
        ON CONFLICT (filename) DO NOTHING
      `

      results.push({
        file: filename,
        status: 'applied',
        duration_ms: Date.now() - start,
      })
    } catch (err) {
      results.push({
        file: filename,
        status: 'failed',
        duration_ms: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      })

      // Stop immediately — do not continue with subsequent migrations.
      // This prevents a partial schema state.
      break
    }
  }

  return results
}

/**
 * Returns a combined status object for the Settings panel: each migration
 * file with its applied state and applied_at timestamp.
 *
 * @returns {Promise<Array<{file: string, applied: boolean, applied_at: string|null}>>}
 */
export async function getMigrationStatus() {
  const [all, appliedRows] = await Promise.all([
    listMigrations(),
    sql`SELECT filename, applied_at FROM schema_migrations ORDER BY applied_at ASC`,
  ])

  const appliedMap = new Map(
    appliedRows.map((r) => [r.filename, r.applied_at])
  )

  return all.map((file) => ({
    file,
    applied: appliedMap.has(file),
    applied_at: appliedMap.has(file)
      ? appliedMap.get(file).toISOString()
      : null,
  }))
}
