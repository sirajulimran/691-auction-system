/**
 * @module lib/db
 * @description Neon PostgreSQL client singleton for AuctionCloud AS.
 *
 * Exports a single `sql` tagged template literal function backed by the
 * @neondatabase/serverless driver. This is the ONLY place a database
 * connection is created — all services and API routes import `sql` from here.
 *
 * Why a tagged template literal?
 *   - Parameterised queries are enforced by the driver — values passed as
 *     template interpolations are NEVER string-concatenated into the SQL.
 *     This eliminates SQL injection by construction (NFR-06).
 *   - Example safe usage:
 *       const rows = await sql`SELECT * FROM users WHERE id = ${userId}`
 *
 * Connection details:
 *   - The DATABASE_URL is read via getDatabaseUrl() from lib/env.js.
 *   - SSL is mandatory — the DATABASE_URL must contain sslmode=require
 *     (Neon enforces this on all connections).
 *   - No connection pool is created here. The @neondatabase/serverless
 *     driver manages HTTP-based connections per invocation, which is the
 *     correct pattern for serverless / edge environments (NFR-01, NFR-04).
 *
 * @see Phase 02 — System Design §4 (Database Design)
 * @see Phase 03 — Implementation Plan Part 01 (P01-T03)
 */

import { neon } from '@neondatabase/serverless'
import { getDatabaseUrl } from './env.js'

/**
 * Neon `sql` tagged template function.
 *
 * The client is initialised lazily on first use so that environment variable
 * overrides (e.g. vitest swapping DATABASE_URL → TEST_DATABASE_URL) are
 * applied before the connection string is read.
 *
 * Use this for ALL database queries throughout the application.
 * Never use raw string concatenation for SQL — always interpolate
 * values as template expressions so the driver can parameterise them.
 *
 * @type {import('@neondatabase/serverless').NeonQueryFunction}
 */
let _client = null

function getClient() {
  if (!_client) _client = neon(getDatabaseUrl())
  return _client
}

/**
 * Lazy sql proxy — initialises the Neon client on first query call.
 * Behaves identically to a direct neon() client for all callers.
 */
export const sql = new Proxy(
  function sql(...args) { return getClient()(...args) },
  {
    apply(_target, _thisArg, args) { return getClient()(...args) },
    get(_target, prop) {
      const client = getClient()
      const val = client[prop]
      return typeof val === 'function' ? val.bind(client) : val
    },
  },
)

export default sql
