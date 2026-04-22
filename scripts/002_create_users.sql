-- =============================================================================
-- Migration: 002_create_users
-- Description: Creates the users table with role enum, soft-delete flag,
--              and an auto-updating updated_at trigger.
-- Traces: FR-01, FR-02, FR-05
-- Design Reference: System Design §4.2
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  email           VARCHAR(255)  UNIQUE NOT NULL,
  password_hash   TEXT          NOT NULL,
  name            VARCHAR(100)  NOT NULL,
  role            VARCHAR(10)   NOT NULL DEFAULT 'user'
                    CHECK (role IN ('user', 'admin')),
  is_active       BOOLEAN       NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- updated_at trigger: automatically sets updated_at = NOW() on every UPDATE.
-- The function is created with CREATE OR REPLACE so re-running this migration
-- is safe (idempotent).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_set_updated_at ON users;

CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
