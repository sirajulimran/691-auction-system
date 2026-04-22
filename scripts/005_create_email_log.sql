-- =============================================================================
-- Migration: 005_create_email_log
-- Description: Creates the email_log table for auditing all outbound email
--              attempts. Every sendMail() call writes a row here regardless
--              of outcome. The retry cron (or manual trigger) scans for rows
--              where status IN ('PENDING', 'RETRYING') and attempts > 0.
--              Status values:
--                PENDING   — mail queued, not yet attempted.
--                SENT      — mail delivered successfully.
--                FAILED    — all retry attempts exhausted.
--                RETRYING  — waiting for next retry attempt.
-- Traces: FR-22, FR-23, FR-24
-- Design Reference: System Design §4.5
-- =============================================================================

CREATE TABLE IF NOT EXISTS email_log (
  id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID          REFERENCES users(id) ON DELETE SET NULL,
  template    VARCHAR(50)   NOT NULL,
  recipient   VARCHAR(255)  NOT NULL,
  subject     VARCHAR(255)  NOT NULL,
  status      VARCHAR(10)   NOT NULL DEFAULT 'PENDING'
                CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'RETRYING')),
  attempts    INTEGER       NOT NULL DEFAULT 0,
  last_error  TEXT,
  sent_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
