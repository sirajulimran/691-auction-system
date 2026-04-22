-- =============================================================================
-- Migration: 006_create_admin_audit_log
-- Description: Creates the admin_audit_log table and its composite indexes.
--              Every sensitive admin operation (migrate, reset, run script,
--              run tests) writes a row here. Rows are immutable — no UPDATE
--              or DELETE is permitted by application code.
--              Outcome values:
--                SUCCESS — operation completed without error.
--                FAILURE — operation failed; error_message is populated.
--                PARTIAL — operation partially completed (e.g. mid-migration).
-- Traces: FR-37
-- Design Reference: System Design §4.6
-- =============================================================================

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id      UUID          REFERENCES users(id) ON DELETE SET NULL,
  action        VARCHAR(64)   NOT NULL
                  CHECK (action IN ('MIGRATE', 'DB_RESET', 'RUN_SCRIPT', 'RUN_TESTS', 'ENV_CHECK')),
  detail        TEXT,
  outcome       VARCHAR(16)   NOT NULL
                  CHECK (outcome IN ('SUCCESS', 'FAILURE', 'PARTIAL')),
  error_message TEXT,
  created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- Indexes: two composite indexes for the Settings panel audit log feed.
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_audit_log_admin_created
  ON admin_audit_log (admin_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_log_action_created
  ON admin_audit_log (action, created_at DESC);
