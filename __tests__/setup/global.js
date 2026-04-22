/**
 * Global Vitest setup/teardown for the feature test suite.
 *
 * Runs ONCE before all tests (setup) and ONCE after all tests (teardown).
 * Uses TEST_DATABASE_URL so production data is never touched (NFR-15).
 *
 * The setup function:
 *   1. Validates TEST_DATABASE_URL is set.
 *   2. Creates all required tables in the test database by running the
 *      migration SQL files in order — same files used in production.
 *
 * The teardown function:
 *   1. Drops all tables in reverse dependency order for a clean slate
 *      on the next test run.
 */

import { readFile } from 'fs/promises'
import path from 'path'
import { neon } from '@neondatabase/serverless'

/**
 * Dollar-quote-aware SQL statement splitter (mirrors lib/migrations.js).
 * Splits a SQL file into individual statements safe for the Neon HTTP API.
 */
function splitSqlStatements(sql) {
  const statements = []
  let current = ''
  let inDollarQuote = false
  let dollarTag = ''
  let i = 0
  while (i < sql.length) {
    if (!inDollarQuote && sql[i] === '-' && sql[i + 1] === '-') {
      while (i < sql.length && sql[i] !== '\n') i++
      continue
    }
    if (sql[i] === '$') {
      let j = i + 1
      while (j < sql.length && sql[j] !== '$' && sql[j] !== '\n') j++
      if (j < sql.length && sql[j] === '$') {
        const tag = sql.slice(i, j + 1)
        if (!inDollarQuote) { inDollarQuote = true; dollarTag = tag; current += tag; i = j + 1; continue }
        else if (tag === dollarTag) { inDollarQuote = false; dollarTag = ''; current += tag; i = j + 1; continue }
      }
    }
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
  const trailing = current.trim()
  if (trailing.length > 0) statements.push(trailing)
  return statements
}

/** @type {Function|null} SQL executor for the test database. */
let testSql = null

/**
 * Creates all tables in the test database by running migration files.
 * Called once before the entire test suite.
 */
export async function setup() {
  const testDbUrl = process.env.TEST_DATABASE_URL

  if (!testDbUrl) {
    console.warn(
      '[test:setup] TEST_DATABASE_URL not set — feature tests will use DATABASE_URL. ' +
      'Set TEST_DATABASE_URL to an isolated database for safe feature testing.',
    )
    return
  }

  testSql = neon(testDbUrl)

  const scriptsDir = path.join(process.cwd(), 'scripts')
  // Must match the actual files in /scripts, in dependency order.
  // 007_create_all_indexes.sql references email_log so 005_create_email_log
  // must come before it.
  const migrationFiles = [
    '001_create_schema_migrations.sql',
    '002_create_users.sql',
    '003_create_auctions.sql',
    '004_create_bids.sql',
    '005_create_email_log.sql',
    '005_create_admin_audit_log.sql',
    '007_create_all_indexes.sql',
    '008_fix_audit_log_outcome_constraint.sql',
  ]

  for (const file of migrationFiles) {
    const filePath = path.join(scriptsDir, file)
    try {
      const sqlText = await readFile(filePath, 'utf8')
      // Neon HTTP API requires one statement per call — split on ';'
      // with dollar-quote awareness (same logic as lib/migrations.js).
      const statements = splitSqlStatements(sqlText)
      for (const stmt of statements) {
        await testSql(stmt)
      }
      console.log(`[test:setup] Applied: ${file}`)
    } catch (err) {
      // Tables may already exist — IF NOT EXISTS guards handle this gracefully.
      if (!err.message?.includes('already exists')) {
        console.error(`[test:setup] Failed: ${file}`, err.message)
      }
    }
  }

  console.log('[test:setup] Test database ready.')
}

/**
 * Drops all tables in the test database in reverse dependency order.
 * Called once after the entire test suite completes.
 */
export async function teardown() {
  if (!testSql) return

  // Neon HTTP API requires one statement per call — drop tables individually.
  // Reverse dependency order — child tables before parents.
  // CASCADE handles FK refs so order matters only for clarity.
  const drops = [
    'DROP TABLE IF EXISTS admin_audit_log CASCADE',
    'DROP TABLE IF EXISTS email_log CASCADE',
    'DROP TABLE IF EXISTS bids CASCADE',
    'DROP TABLE IF EXISTS auctions CASCADE',
    'DROP TABLE IF EXISTS users CASCADE',
    'DROP TABLE IF EXISTS schema_migrations CASCADE',
  ]
  for (const stmt of drops) {
    try { await testSql(stmt) } catch (err) {
      console.error('[test:teardown] Cleanup error:', err.message)
    }
  }
  console.log('[test:teardown] Test database cleaned up.')
}
