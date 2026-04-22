-- =============================================================================
-- Migration: 003_create_auctions
-- Description: Creates the auctions table with status enum, pricing fields,
--              winner reference, and auto-updating updated_at trigger.
--              The status column drives the entire auction lifecycle:
--                ACTIVE     — auction is live and accepting bids.
--                RESTARTING — cron is in the process of extending the window.
--                CLOSED     — a winner was found; auction is finalised.
-- Traces: FR-08, FR-09, FR-19, FR-20, FR-21
-- Design Reference: System Design §4.3
-- =============================================================================

CREATE TABLE IF NOT EXISTS auctions (
  id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  title           VARCHAR(255)    NOT NULL,
  description     TEXT,
  starting_price  NUMERIC(12, 2)  NOT NULL    CHECK (starting_price > 0),
  current_price   NUMERIC(12, 2)  NOT NULL    CHECK (current_price >= starting_price),
  status          VARCHAR(16)     NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'CLOSED', 'RESTARTING')),
  winner_id       UUID            REFERENCES users(id) ON DELETE SET NULL,
  close_at        TIMESTAMPTZ     NOT NULL,
  created_by      UUID            NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- updated_at trigger: reuses set_updated_at() function from migration 002.
-- ---------------------------------------------------------------------------

DROP TRIGGER IF EXISTS auctions_set_updated_at ON auctions;

CREATE TRIGGER auctions_set_updated_at
  BEFORE UPDATE ON auctions
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
