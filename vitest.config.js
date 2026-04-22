import { defineConfig } from 'vitest/config'
import path from 'path'

/**
 * Vitest configuration for AuctionCloud AS.
 *
 * Two test suites:
 *   - unit:    __tests__/unit/**   — pure function tests, no database, no HTTP.
 *   - feature: __tests__/feature/** — full route handler tests against TEST_DATABASE_URL.
 *
 * Global setup seeds the test database before the feature suite runs and tears
 * it down afterwards. Unit tests have no setup requirements.
 *
 * @see https://vitest.dev/config/
 */
export default defineConfig({
  /**
   * Top-level resolve — applies to ALL module resolution including tests.
   * next/server and next/headers must be aliased here (not inside test: {})
   * so that route handler imports resolve correctly in the Vitest worker.
   */
  resolve: {
    alias: {
      '@':            path.resolve(process.cwd()),
      'next/server':  path.resolve(process.cwd(), '__tests__/mocks/next-server.js'),
      'next/headers': path.resolve(process.cwd(), '__tests__/mocks/next-headers.js'),
    },
  },

  test: {
    /**
     * Node environment — required for database access and crypto APIs.
     * Do NOT use 'jsdom' — this is a server-side test suite.
     */
    environment: 'node',

    /**
     * Test file discovery pattern — both unit and feature suites.
     */
    include: ['__tests__/**/*.test.js'],

    /**
     * Global setup and teardown for the feature test database.
     * The setup file creates all tables in the test database before
     * feature tests run, and drops them after.
     */
    globalSetup: './__tests__/setup/global.js',

    /**
     * Coverage configuration — v8 provider (fastest, no instrumentation).
     * Run with: pnpm test:coverage
     * Target: 80%+ on lib/ files.
     */
    coverage: {
      provider:  'v8',
      reporter:  ['text', 'json', 'html'],
      include:   ['lib/**/*.js'],
      exclude:   ['lib/migrations.js'],  // DDL runner — not meaningfully unit-testable
      thresholds: {
        lines:      80,
        functions:  80,
        branches:   70,
        statements: 80,
      },
    },

    /**
     * setupFiles runs inside each worker thread before any test file is
     * imported. env.js swaps DATABASE_URL → TEST_DATABASE_URL so every
     * service that reads process.env.DATABASE_URL hits the test database.
     */
    setupFiles: ['./__tests__/setup/env.js'],

    /**
     * Test timeout — unit tests should complete in < 5s total.
     * Feature tests may take up to 30s for database operations.
     */
    testTimeout:  30_000,
    hookTimeout:  30_000,

    /**
     * Sequence — run unit tests before feature tests so fast feedback
     * is available without waiting for DB operations.
     */
    sequence: {
      shuffle: false,
    },
  },
})
