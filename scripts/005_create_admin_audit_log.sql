-- Migration 005: Admin audit log table
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id     UUID        REFERENCES users(id) ON DELETE SET NULL,
  action       TEXT        NOT NULL,
  detail       TEXT,
  outcome      TEXT        NOT NULL DEFAULT 'success' CHECK (outcome IN ('success','failure')),
  error_message TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_admin_id  ON admin_audit_log (admin_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_action    ON admin_audit_log (action);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON admin_audit_log (created_at DESC);
