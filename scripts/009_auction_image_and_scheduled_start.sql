-- =============================================================================
-- Migration: 009_auction_image_and_scheduled_start
-- Description:
--   1. Adds `image_url` TEXT column to auctions — stores the Vercel Blob public
--      URL of the uploaded auction image (nullable, no default).
--   2. Adds `scheduled_start_at` TIMESTAMPTZ column to auctions — when set, the
--      auction is in SCHEDULED status and the cron activates it at that time.
--      When NULL the auction starts immediately on creation (existing behaviour).
--   3. Adds SCHEDULED to the auction status check constraint so the new state is
--      valid at the DB level.
--   4. Creates index on (status, scheduled_start_at) for efficient cron queries.
-- Rollback: see bottom of file (commented out).
-- =============================================================================

BEGIN;

-- 1. image_url ─────────────────────────────────────────────────────────────────
ALTER TABLE auctions
  ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT NULL;

-- 2. scheduled_start_at ────────────────────────────────────────────────────────
ALTER TABLE auctions
  ADD COLUMN IF NOT EXISTS scheduled_start_at TIMESTAMPTZ DEFAULT NULL;

-- 3. Extend status check constraint to include SCHEDULED ───────────────────────
-- Drop the existing check constraint (name may vary — look it up first to be safe).
DO $$
DECLARE
  v_constraint_name TEXT;
BEGIN
  SELECT conname
    INTO v_constraint_name
    FROM pg_constraint
   WHERE conrelid = 'auctions'::regclass
     AND contype  = 'c'
     AND pg_get_constraintdef(oid) LIKE '%status%'
   LIMIT 1;

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE auctions DROP CONSTRAINT %I', v_constraint_name);
  END IF;
END;
$$;

ALTER TABLE auctions
  ADD CONSTRAINT auctions_status_check
  CHECK (status IN ('ACTIVE', 'RESTARTING', 'CLOSED', 'SCHEDULED'));

-- 4. Index for cron activation query ─────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_auctions_scheduled
  ON auctions (status, scheduled_start_at)
  WHERE status = 'SCHEDULED';

COMMIT;

-- =============================================================================
-- ROLLBACK (run manually if needed):
-- BEGIN;
-- DROP INDEX IF EXISTS idx_auctions_scheduled;
-- ALTER TABLE auctions DROP CONSTRAINT IF EXISTS auctions_status_check;
-- ALTER TABLE auctions ADD CONSTRAINT auctions_status_check
--   CHECK (status IN ('ACTIVE', 'RESTARTING', 'CLOSED'));
-- ALTER TABLE auctions DROP COLUMN IF EXISTS scheduled_start_at;
-- ALTER TABLE auctions DROP COLUMN IF EXISTS image_url;
-- COMMIT;
-- =============================================================================
