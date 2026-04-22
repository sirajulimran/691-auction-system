-- =============================================================================
-- Migration: 004_create_bids
-- Description: Creates the bids table. Bids are immutable — once placed they
--              are never updated, only their status may change when a winner
--              is determined. No updated_at column by design.
--              Status values:
--                VALID   — bid placed successfully, still in contention.
--                INVALID — bid was invalidated (e.g. auction restarted).
--                WINNER  — this bid won the auction.
-- Traces: FR-10, FR-11, FR-12, FR-13, BR-01, BR-02, BR-05
-- Design Reference: System Design §4.4
-- =============================================================================

CREATE TABLE IF NOT EXISTS bids (
  id          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id  UUID            NOT NULL REFERENCES auctions(id) ON DELETE CASCADE,
  bidder_id   UUID            NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  amount      NUMERIC(12, 2)  NOT NULL    CHECK (amount > 0),
  status      VARCHAR(10)     NOT NULL DEFAULT 'VALID'
                CHECK (status IN ('VALID', 'INVALID', 'WINNER')),
  placed_at   TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);
