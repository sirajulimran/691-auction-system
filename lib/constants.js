/**
 * @module lib/constants
 * @description Application-wide constants for AuctionCloud AS.
 *
 * This is the single source of truth for all magic numbers, string literals,
 * and enumeration-style values used across the codebase.
 *
 * Rules:
 *   - Never hard-code these values anywhere else. Always import from here.
 *   - All objects are frozen (Object.freeze) to prevent accidental mutation.
 *
 * @see Phase 01 — Requirements §5 (Functional Requirements)
 * @see Phase 02 — System Design §4 (Database Design)
 * @see Phase 03 — Implementation Plan Part 01 (P01-T04)
 */

/**
 * Duration of a single auction window in seconds.
 * After this many seconds with no valid bid, the cron job restarts
 * the auction for another identical window (FR-20, FR-21, BR-06).
 *
 * @type {number}
 */
export const AUCTION_DURATION_SECONDS = 300 // 5 minutes

/**
 * Name of the HTTP-only cookie used to store the JWT access token
 * on the client side (FR-04).
 *
 * @type {string}
 */
export const TOKEN_COOKIE_NAME = 'ac_token'

/**
 * User role constants.
 * Stored in the `role` column of the `users` table and embedded
 * in the JWT `role` claim.
 *
 * @readonly
 * @enum {string}
 */
export const ROLES = Object.freeze({
  /** Standard registered user — can list items and place bids. */
  USER:  'user',
  /** Administrator — full backoffice access, can manage all resources. */
  ADMIN: 'admin',
})

/**
 * Auction status constants.
 * Stored in the `status` column of the `auctions` table.
 *
 * State machine:
 *   ACTIVE → RESTARTING → ACTIVE (indefinitely, when no bids — FR-20, FR-21)
 *   ACTIVE → CLOSED (when a winning bid is found — FR-22)
 *
 * @readonly
 * @enum {string}
 */
export const AUCTION_STATUS = Object.freeze({
  /**
   * Auction has a future scheduled_start_at and has not yet gone live.
   * The cron activates it when scheduled_start_at <= NOW().
   */
  SCHEDULED:  'SCHEDULED',
  /** Auction is open for bidding. close_at is set and counting down. */
  ACTIVE:     'ACTIVE',
  /**
   * Transitional state set by the cron job when the auction window closes
   * with no valid bids. The cron immediately resets close_at and returns
   * the status to ACTIVE. External consumers should never see this state
   * for more than a few milliseconds.
   */
  RESTARTING: 'RESTARTING',
  /** Auction has ended. A winner has been determined. Immutable. */
  CLOSED:     'CLOSED',
})

/**
 * Bid status constants.
 * Stored in the `status` column of the `bids` table.
 *
 * @readonly
 * @enum {string}
 */
export const BID_STATUS = Object.freeze({
  /** Bid meets all business rules and is currently active. */
  VALID:   'VALID',
  /** Bid was outbid or invalidated (e.g. placed after auction closed). */
  INVALID: 'INVALID',
  /** This bid is the winning bid — auction is CLOSED with this bid as winner. */
  WINNER:  'WINNER',
})

/**
 * Email log status constants.
 * Stored in the `status` column of the `email_log` table.
 *
 * @readonly
 * @enum {string}
 */
export const EMAIL_STATUS = Object.freeze({
  /** Email is queued and waiting to be sent. */
  PENDING:  'PENDING',
  /** Email was delivered successfully. */
  SENT:     'SENT',
  /** All send attempts failed. */
  FAILED:   'FAILED',
  /** A retry attempt is in progress. */
  RETRYING: 'RETRYING',
})

/**
 * Admin audit log action type constants.
 * Stored in the `action` column of the `admin_audit_log` table (FR-37).
 *
 * @readonly
 * @enum {string}
 */
export const AUDIT_ACTION = Object.freeze({
  MIGRATE:    'MIGRATE',
  DB_RESET:   'DB_RESET',
  RUN_SCRIPT: 'RUN_SCRIPT',
  RUN_TESTS:  'RUN_TESTS',
  ENV_CHECK:  'ENV_CHECK',
})

/**
 * Admin audit log outcome constants.
 * Stored in the `outcome` column of the `admin_audit_log` table (FR-37).
 *
 * @readonly
 * @enum {string}
 */
export const AUDIT_OUTCOME = Object.freeze({
  SUCCESS: 'SUCCESS',
  FAILURE: 'FAILURE',
  PARTIAL: 'PARTIAL',
})

/**
 * Pusher channel name constructors.
 * Centralises all channel and event name strings to prevent typos
 * and make channel topology easy to audit (System Design §9).
 *
 * @namespace
 */
export const CHANNELS = Object.freeze({
  /**
   * Per-auction private channel.
   * All bid and lifecycle events for a specific auction are broadcast here.
   *
   * @param {string} auctionId - The auction UUID.
   * @returns {string} Pusher channel name.
   */
  AUCTION: (auctionId) => `private-auction-${auctionId}`,

  /**
   * System-wide admin channel.
   * Used to broadcast admin-level events (auction created, reset, etc.).
   *
   * @returns {string} Pusher channel name.
   */
  ADMIN: 'private-admin',

  /**
   * Global public feed channel.
   * Used to broadcast auction-level price updates to the auction list page.
   */
  GLOBAL: 'global-auction',

  /**
   * Per-user private channel for in-app notifications.
   * The notification service pushes notification:created events here so the
   * browser receives them in real time without polling.
   *
   * @param {string} userId - The user UUID.
   * @returns {string} Pusher channel name.
   */
  USER: (userId) => `private-user-${userId}`,
})

/**
 * Pusher event name constants.
 * All events that can be triggered on CHANNELS.AUCTION or CHANNELS.ADMIN.
 *
 * @readonly
 * @enum {string}
 */
export const EVENTS = Object.freeze({
  /** A new valid bid was placed. Payload: { bid, auction }. */
  BID_PLACED:        'bid:placed',
  /** Auction closed with a winner. Payload: { auction, winnerBid, winner }. */
  AUCTION_CLOSED:    'auction:closed',
  /** Auction restarted (no bids found). Payload: { auction, newCloseAt }. */
  AUCTION_RESTARTED: 'auction:restarted',
  /** A new auction was created. Payload: { auction }. */
  AUCTION_CREATED:   'auction:created',
  /** A scheduled auction went live. Payload: { auction }. */
  AUCTION_ACTIVATED: 'auction:activated',
  /** A new in-app notification was created for a user. Payload: { notification }. */
  NOTIFICATION_CREATED: 'notification:created',
})

/**
 * In-app notification type constants.
 * Stored in the `type` column of the `notifications` table.
 *
 * @readonly
 * @enum {string}
 */
export const NOTIFICATION_TYPE = Object.freeze({
  /** A new auction was created and listed. */
  NEW_AUCTION:       'NEW_AUCTION',
  /** A new bid was placed on an auction. */
  NEW_BID:           'NEW_BID',
  /** The user won an auction. */
  AUCTION_WON:       'AUCTION_WON',
  /** The user did not win an auction. */
  AUCTION_LOST:      'AUCTION_LOST',
  /** An auction was extended / restarted with a new close time. */
  AUCTION_RESTARTED: 'AUCTION_RESTARTED',
  /** A scheduled auction went live. */
  AUCTION_ACTIVATED: 'AUCTION_ACTIVATED',
})

/**
 * Pagination defaults — applied by lib/paginate.js when query params are absent.
 *
 * @readonly
 */
export const PAGINATION = Object.freeze({
  /** Default page number when ?page is not supplied. */
  DEFAULT_PAGE:  1,
  /** Default items per page when ?limit is not supplied. */
  DEFAULT_LIMIT: 20,
  /** Maximum items per page — hard cap regardless of what the client requests. */
  MAX_LIMIT:     100,
})
