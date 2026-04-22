-- =============================================================================
-- Migration: 007_create_all_indexes
-- Description: Creates all application performance indexes. Using
--              CREATE INDEX IF NOT EXISTS makes every statement idempotent.
--              All indexes are chosen based on the query patterns documented
--              in System Design §4.7.
-- Traces: NFR-01, NFR-04
-- Design Reference: System Design §4.7
-- =============================================================================

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------

-- Login lookup: WHERE email = $1
CREATE INDEX IF NOT EXISTS idx_users_email
  ON users (email);

-- ---------------------------------------------------------------------------
-- auctions
-- ---------------------------------------------------------------------------

-- Cron auction-close query: WHERE status = 'ACTIVE' AND close_at <= NOW()
-- This composite index is the most critical in the system — it makes the
-- FOR UPDATE SKIP LOCKED cron query O(log n) instead of a full table scan.
CREATE INDEX IF NOT EXISTS idx_auctions_status_close_at
  ON auctions (status, close_at);

-- Seller's auction list: WHERE created_by = $1
CREATE INDEX IF NOT EXISTS idx_auctions_created_by
  ON auctions (created_by);

-- ---------------------------------------------------------------------------
-- bids
-- ---------------------------------------------------------------------------

-- Bid history for an auction: WHERE auction_id = $1 ORDER BY placed_at DESC
CREATE INDEX IF NOT EXISTS idx_bids_auction_placed_at
  ON bids (auction_id, placed_at DESC);

-- Bidder's active bids check (deregistration guard BR-04):
-- WHERE bidder_id = $1
CREATE INDEX IF NOT EXISTS idx_bids_bidder_id
  ON bids (bidder_id);

-- ---------------------------------------------------------------------------
-- email_log
-- ---------------------------------------------------------------------------

-- Retry queue scan: WHERE status IN ('PENDING', 'RETRYING')
CREATE INDEX IF NOT EXISTS idx_email_log_status
  ON email_log (status);
