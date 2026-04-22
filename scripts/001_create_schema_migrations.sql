-- =============================================================================
-- Migration: 001_create_schema_migrations
-- Description: Creates the schema_migrations tracking table.
--              This is the FIRST migration and MUST be applied before all
--              others. The migrations runner checks this table to determine
--              which subsequent migrations have already been applied.
-- Traces: FR-30, FR-31
-- =============================================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  id          SERIAL          PRIMARY KEY,
  filename    VARCHAR(255)    UNIQUE NOT NULL,
  applied_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);
