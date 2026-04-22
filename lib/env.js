/**
 * @module lib/env
 * @description Environment variable validator and accessor for AuctionCloud AS.
 *
 * This module is the ONLY place where process.env is read directly.
 * All other modules must import accessors from here — never use
 * process.env directly anywhere else in the codebase.
 *
 * SECURITY GATE (NFR-07, NFR-13):
 *   validateEnv() is called at module load time. If any required variable
 *   is absent, the application throws at boot — not silently at runtime.
 *   This prevents insecure or misconfigured deployments from starting.
 *
 * @see Phase 02 — System Design §16 (Environment Variables Reference)
 * @see Phase 03 — Implementation Plan Part 01 (P01-T02)
 */

/**
 * The complete list of environment variables that MUST be present at boot.
 * Any variable not in this list is optional and accessed with a fallback.
 *
 * @type {string[]}
 */
const REQUIRED_ENV_VARS = [
  'JWT_SECRET',
  'DATABASE_URL',
]

/**
 * Validates that all required environment variables are present.
 * Throws a descriptive Error listing every missing variable if any are absent.
 * Called automatically at module load — do not call manually.
 *
 * @throws {Error} If one or more required environment variables are missing.
 * @returns {void}
 */
function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || process.env[key].trim() === ''
  )

  if (missing.length > 0) {
    throw new Error(
      [
        '',
        '========================================================',
        '  AuctionCloud AS — Missing Required Environment Variables',
        '========================================================',
        '  The following environment variables must be set before',
        '  the application can start:',
        '',
        ...missing.map((key) => `    - ${key}`),
        '',
        '  Add them to your .env.local file (development) or to',
        '  Vercel Project Settings → Environment Variables (production).',
        '',
        '  See /docs/design#envvars for setup instructions.',
        '========================================================',
        '',
      ].join('\n')
    )
  }
}

// ── Run the gate at module load time ─────────────────────────────────────────
// If this throws, the import itself fails and the app cannot start.
validateEnv()

// ── Accessors (all other modules use these, never process.env directly) ──────

/**
 * Returns the JWT signing secret.
 * Guaranteed non-empty after validateEnv() passes.
 *
 * @returns {string} The JWT_SECRET value.
 */
export function getJwtSecret() {
  return process.env.JWT_SECRET
}

/**
 * Returns the JWT token expiry in seconds.
 * Defaults to 86400 (24 hours) if JWT_EXPIRY is not set.
 *
 * @returns {number} Token lifetime in seconds.
 */
export function getJwtExpiry() {
  const raw = process.env.JWT_EXPIRY
  const parsed = parseInt(raw, 10)
  return isNaN(parsed) ? 86400 : parsed
}

/**
 * Returns the production Neon PostgreSQL connection string.
 * Guaranteed non-empty after validateEnv() passes.
 *
 * @returns {string} The DATABASE_URL value.
 */
export function getDatabaseUrl() {
  return process.env.DATABASE_URL
}

/**
 * Returns the test / sandbox Neon PostgreSQL connection string.
 * Used exclusively by the test runner in Sandbox mode (FR-34, NFR-15).
 * Returns null if not set — callers must handle this case.
 *
 * @returns {string|null} The TEST_DATABASE_URL value, or null if absent.
 */
export function getTestDatabaseUrl() {
  return process.env.TEST_DATABASE_URL || null
}

/**
 * Returns the Vercel Cron shared secret.
 * Used by withCron() middleware to authenticate cron requests.
 *
 * @returns {string|null} The CRON_SECRET value, or null if not set.
 */
export function getCronSecret() {
  return process.env.CRON_SECRET || null
}

/**
 * Returns all Pusher server-side credentials as an object.
 * Returns null for any field that is not set.
 *
 * @returns {{ appId: string|null, key: string|null, secret: string|null, cluster: string|null }}
 */
export function getPusherConfig() {
  return {
    appId:   process.env.PUSHER_APP_ID    || null,
    key:     process.env.PUSHER_KEY        || null,
    secret:  process.env.PUSHER_SECRET     || null,
    cluster: process.env.PUSHER_CLUSTER    || null,
  }
}

/**
 * Returns all SMTP configuration values as an object.
 * Returns null for any field that is not set.
 *
 * @returns {{ host: string|null, port: number|null, user: string|null, pass: string|null, from: string|null }}
 */
export function getSmtpConfig() {
  return {
    host: process.env.SMTP_HOST || null,
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : null,
    user: process.env.SMTP_USER || null,
    pass: process.env.SMTP_PASS || null,
    from: process.env.SMTP_FROM || null,
  }
}

/**
 * Returns the admin DB reset passphrase.
 * Required before the DB reset operation in the Settings panel (FR-32, NFR-14).
 *
 * @returns {string|null} The ADMIN_RESET_PASSPHRASE value, or null if not set.
 */
export function getAdminResetPassphrase() {
  return process.env.ADMIN_RESET_PASSPHRASE || null
}

/**
 * Returns the canonical public URL of the deployed application.
 * Used for email links and absolute URL generation.
 * Defaults to http://localhost:3000 in development.
 *
 * @returns {string} The NEXT_PUBLIC_APP_URL value or localhost fallback.
 */
export function getAppUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
}

/**
 * Checks whether a given environment variable key is set (non-empty).
 * Used by GET /api/admin/env to build the status board without leaking values.
 *
 * @param {string} key - The environment variable name to check.
 * @returns {boolean} True if the variable is set and non-empty.
 */
export function isEnvSet(key) {
  return !!(process.env[key] && process.env[key].trim() !== '')
}

/**
 * Returns the full list of required env var keys (for status board).
 *
 * @returns {string[]} Array of required env var key names.
 */
export function getRequiredEnvVarKeys() {
  return [...REQUIRED_ENV_VARS]
}

/**
 * Returns the bootstrap admin credentials used exclusively by the
 * one-time POST /api/setup endpoint to run migrations and create the
 * first admin user. Never used anywhere else in the codebase.
 *
 * @returns {{ email: string, password: string }}
 */
export function getBootstrapAdminCredentials() {
  return {
    email:    process.env.ADMIN_EMAIL    ?? '',
    password: process.env.ADMIN_PASSWORD ?? '',
  }
}

/**
 * Returns true only if both ADMIN_EMAIL and ADMIN_PASSWORD are set.
 * Used by the /setup page UI to show or hide the setup form.
 *
 * @returns {boolean}
 */
export function isBootstrapConfigured() {
  return Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD)
}

/**
 * Returns true when the application is running in debug / developer mode.
 *
 * When true:
 *   - Docs navigation links are visible on the landing page and backoffice.
 *   - The Settings and Tests pages are visible in the backoffice sidebar.
 *
 * Controlled by the NEXT_PUBLIC_DEBUG_MODE environment variable.
 * The NEXT_PUBLIC_ prefix makes it readable in Client Components without an
 * API round-trip. Set it to the string "true" to enable debug mode.
 *
 * @returns {boolean}
 */
export function isDebugMode() {
  return process.env.NEXT_PUBLIC_DEBUG_MODE === 'true'
}
