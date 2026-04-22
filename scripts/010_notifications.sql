-- =============================================================================
-- Migration 010 — In-App Notification System
-- =============================================================================
-- Creates the `notifications` table used to persist every in-app notification.
-- Each row targets exactly one user and carries a typed payload so the UI can
-- render rich content (icon, body, deep link) without extra DB joins.
--
-- Backward-compatible: additive only, no existing tables are altered.
-- =============================================================================

-- ─── Type enum ───────────────────────────────────────────────────────────────
-- Using a TEXT column with a CHECK constraint so new types can be added via
-- a simple ALTER TABLE … DROP CONSTRAINT / ADD CONSTRAINT without a full enum
-- migration (which requires an exclusive lock and cannot run in a transaction).

DO $$ BEGIN
  -- no-op if the table already exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE  table_schema = 'public'
    AND    table_name   = 'notifications'
  ) THEN

    CREATE TABLE notifications (
      id          UUID                     PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id     UUID                     NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type        TEXT                     NOT NULL,
      title       TEXT                     NOT NULL,
      body        TEXT                     NOT NULL DEFAULT '',
      -- Optional deep-link back to the relevant auction. NULL for system notices.
      auction_id  UUID                     REFERENCES auctions(id) ON DELETE SET NULL,
      -- Extra JSON bag for type-specific data (e.g. bid amount, winner name).
      -- Kept as TEXT so it works on all PG versions without jsonb support checks.
      meta        JSONB                    NOT NULL DEFAULT '{}',
      is_read     BOOLEAN                  NOT NULL DEFAULT FALSE,
      created_at  TIMESTAMPTZ              NOT NULL DEFAULT NOW(),

      CONSTRAINT notifications_type_check CHECK (
        type IN (
          'NEW_AUCTION',
          'NEW_BID',
          'AUCTION_WON',
          'AUCTION_LOST',
          'AUCTION_RESTARTED',
          'AUCTION_ACTIVATED'
        )
      )
    );

  END IF;
END $$;

-- ─── Indexes ─────────────────────────────────────────────────────────────────

-- Fast unread badge count per user (most frequent query)
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications (user_id, is_read)
  WHERE is_read = FALSE;

-- Feed listing: newest-first per user (covers the notification page query)
CREATE INDEX IF NOT EXISTS idx_notifications_user_created
  ON notifications (user_id, created_at DESC);

-- Lookup by auction for deletion/cascade reference
CREATE INDEX IF NOT EXISTS idx_notifications_auction_id
  ON notifications (auction_id)
  WHERE auction_id IS NOT NULL;
