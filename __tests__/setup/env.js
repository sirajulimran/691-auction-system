/**
 * Test environment setup — runs inside every Vitest worker before any test
 * file is imported. Sets DATABASE_URL to TEST_DATABASE_URL so all services
 * that read process.env.DATABASE_URL at call time hit the test database.
 *
 * This runs before module-level code in test files, so the lazy db.js client
 * picks up the correct URL on its first initialisation.
 */

if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    '[test:env] TEST_DATABASE_URL is not set. ' +
    'Add it to your environment variables in Settings → Vars.',
  )
}

// Swap DATABASE_URL → TEST_DATABASE_URL for the duration of the test run.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
