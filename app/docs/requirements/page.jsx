import DocToc from '@/components/docs/DocToc'

/**
 * RequirementsPage — Phase 01: System Requirements Gathering & Analysis
 *
 * This document captures the full requirements analysis for the AuctionCloud
 * Auction System (AS) derived from the protocol specification. It is written
 * to be readable by both technical engineers and non-technical stakeholders.
 *
 * Sections:
 *  1. Document Overview
 *  2. Glossary
 *  3. System Overview & Scope
 *  4. Actors & Roles
 *  5. Functional Requirements (FR)
 *  6. Non-Functional Requirements (NFR)
 *  7. Use Case Catalogue
 *  8. Business Rules
 *  9. Constraints & Assumptions
 * 10. Acceptance Criteria
 */

const toc = [
  { id: 'overview',       label: '1. Document Overview'           },
  { id: 'glossary',       label: '2. Glossary'                    },
  { id: 'scope',          label: '3. System Overview & Scope'     },
  { id: 'actors',         label: '4. Actors & Roles'              },
  { id: 'functional',     label: '5. Functional Requirements'     },
  { id: 'nonfunctional',  label: '6. Non-Functional Requirements' },
  { id: 'usecases',       label: '7. Use Case Catalogue'          },
  { id: 'business-rules', label: '8. Business Rules'              },
  { id: 'constraints',    label: '9. Constraints & Assumptions'   },
  { id: 'acceptance',     label: '10. Acceptance Criteria'        },
]

export default function RequirementsPage() {
  return (
    <div className="flex gap-10">
      {/* ── Document body ── */}
      <article className="flex-1 min-w-0 doc-content">

        {/* Breadcrumb */}
        <p className="text-xs font-mono text-[var(--muted-foreground)] mb-4">
          docs / <span className="text-[var(--brand)]">requirements</span>
        </p>

        {/* Title block */}
        <h1>System Requirements Gathering &amp; Analysis</h1>
        <div className="flex flex-wrap items-center gap-3 mt-3 mb-8">
          <span className="text-xs font-mono px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            Phase 01 — Approved
          </span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Version 1.7.0</span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Last updated: 2026-04-22</span>
        </div>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 1. Document Overview                                            */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="overview">
          <h2>1. Document Overview</h2>
          <p>
            This document constitutes the <strong>System Requirements Specification (SRS)</strong> for the
            AuctionCloud Auction System (AS). It has been produced as the first deliverable of the
            Software Development Life Cycle (SDLC) and serves as the contractual baseline between
            stakeholders and the engineering team.
          </p>
          <p>
            All subsequent phases — system design, implementation, testing, and deployment — must
            trace back to the requirements catalogued here. Any change to a requirement after
            sign-off must go through a formal <strong>Change Request (CR)</strong> process.
          </p>
          <blockquote>
            <strong>Source:</strong> Requirements are derived directly from the <em>Auction System Protocol
            Description</em> specification document provided by the project owner.
          </blockquote>
        </section>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 2. Glossary                                                     */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="glossary">
          <h2>2. Glossary</h2>
          <table>
            <thead>
              <tr>
                <th>Term</th>
                <th>Definition</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><strong>AS</strong></td><td>Auction System — the cloud-hosted SaaS platform being built.</td></tr>
              <tr><td><strong>End-User</strong></td><td>A human who interacts with the AS via a client application.</td></tr>
              <tr><td><strong>Registered User</strong></td><td>An end-user who has successfully completed registration with the AS.</td></tr>
              <tr><td><strong>Seller</strong></td><td>A registered user currently offering one or more items for auction.</td></tr>
              <tr><td><strong>Bidder</strong></td><td>A registered user who places one or more bids on an auctioned item.</td></tr>
              <tr><td><strong>Auction</strong></td><td>A timed sale event for a single item, lasting exactly 5 minutes per cycle.</td></tr>
              <tr><td><strong>Bid</strong></td><td>A monetary offer submitted by a bidder for an item under auction.</td></tr>
              <tr><td><strong>Highest Bid</strong></td><td>The current maximum bid amount for an active auction.</td></tr>
              <tr><td><strong>Winner</strong></td><td>The bidder whose bid is the highest at auction close; ties broken by earliest timestamp.</td></tr>
              <tr><td><strong>Auction Cycle</strong></td><td>One 5-minute auction window. Re-starts automatically and indefinitely if no valid bid is received — there is no maximum restart count.</td></tr>
              <tr><td><strong>JWT</strong></td><td>JSON Web Token — used for stateless authentication across all API calls.</td></tr>
              <tr><td><strong>SaaS</strong></td><td>Software as a Service — the delivery model for the AS.</td></tr>
              <tr><td><strong>ACID</strong></td><td>Atomicity, Consistency, Isolation, Durability — properties guaranteed by Neon PostgreSQL transactions.</td></tr>
              <tr><td><strong>FR</strong></td><td>Functional Requirement — what the system must do.</td></tr>
              <tr><td><strong>NFR</strong></td><td>Non-Functional Requirement — how well the system must do it.</td></tr>
            </tbody>
          </table>
        </section>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 3. System Overview & Scope                                      */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="scope">
          <h2>3. System Overview &amp; Scope</h2>
          <p>
            The Auction System (AS) is a <strong>cloud-hosted SaaS platform</strong> that enables registered
            end-users to list items for sale via timed auctions and to bid competitively on items
            offered by other users. The platform is designed for <strong>scalability and elasticity</strong>
            in the cloud, meaning it can handle variable load by leveraging serverless infrastructure
            (Next.js on Vercel) and a managed database (Neon PostgreSQL).
          </p>

          <h3>3.1 In Scope</h3>
          <ul>
            <li>User registration and deregistration with business-rule enforcement.</li>
            <li>Authenticated access to all auction operations via JWT tokens.</li>
            <li>Creating and advertising items for auction.</li>
            <li>Placing bids and real-time highest-bid broadcasts to all registered users via Pusher.</li>
            <li>Automated 5-minute auction lifecycle managed by Vercel Cron jobs.</li>
            <li>Winner determination, tie-breaking by earliest bid timestamp, and notifications.</li>
            <li>Automatic re-auction cycle when no valid bid is received.</li>
            <li>Email notifications via SMTP (registration, auction events, winner announcement).</li>
            <li>RESTful API backend with proper validation, error handling, and documentation.</li>
            <li>Backoffice / admin dashboard for monitoring and management.</li>
            <li>Unit and feature/integration test suites.</li>
          </ul>

          <h3>3.2 Out of Scope</h3>
          <ul>
            <li>Payment processing or financial transaction handling (Phase 2).</li>
            <li>Mobile native applications (web-first only).</li>
            <li>Third-party OAuth social login (JWT username/password only in Phase 1).</li>
            <li>Item image storage or media management (Phase 2).</li>
            <li>Multi-currency or internationalisation (Phase 2).</li>
          </ul>
        </section>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 4. Actors & Roles                                               */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="actors">
          <h2>4. Actors &amp; Roles</h2>
          <table>
            <thead>
              <tr>
                <th>Actor</th>
                <th>Type</th>
                <th>Description</th>
                <th>Privileges</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Guest</strong></td>
                <td>Human</td>
                <td>Unauthenticated visitor. Can only access the registration endpoint.</td>
                <td>Register only.</td>
              </tr>
              <tr>
                <td><strong>Registered User</strong></td>
                <td>Human</td>
                <td>Authenticated user with a unique name. Can list items and bid.</td>
                <td>Full auction participation.</td>
              </tr>
              <tr>
                <td><strong>Seller</strong></td>
                <td>Human (Role)</td>
                <td>A registered user currently advertising ≥ 1 item for auction.</td>
                <td>Subset of Registered User.</td>
              </tr>
              <tr>
                <td><strong>Bidder</strong></td>
                <td>Human (Role)</td>
                <td>A registered user currently leading with the highest bid on ≥ 1 item.</td>
                <td>Subset of Registered User.</td>
              </tr>
              <tr>
                <td><strong>Admin</strong></td>
                <td>Human</td>
                <td>Internal operator with access to the backoffice dashboard.</td>
                <td>Read/write access to all system data, user management, monitoring.</td>
              </tr>
              <tr>
                <td><strong>Cron Scheduler</strong></td>
                <td>System</td>
                <td>Vercel Cron Job that triggers auction lifecycle events (open, close, restart).</td>
                <td>Internal API calls only, not exposed to end-users.</td>
              </tr>
              <tr>
                <td><strong>Pusher Service</strong></td>
                <td>External System</td>
                <td>Broadcasts real-time bid updates and auction events to all connected clients.</td>
                <td>Publish-only from server; subscribe from client.</td>
              </tr>
              <tr>
                <td><strong>SMTP Mailer</strong></td>
                <td>External System</td>
                <td>Sends transactional emails (welcome, bid update, winner announcement).</td>
                <td>Outbound only.</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 5. Functional Requirements                                      */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="functional">
          <h2>5. Functional Requirements</h2>
          <p>
            Each requirement is tagged with a unique identifier <code>FR-XX</code>, a priority level
            (Must / Should / Could), and the actor(s) involved.
          </p>

          <h3>5.1 User Registration &amp; Authentication</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr><td><code>FR-01</code></td><td>The system shall allow a guest to register with a <strong>unique name</strong> and a password.</td><td>Must</td><td>Guest</td></tr>
              <tr><td><code>FR-02</code></td><td>The system shall reject registration if the name is already taken and return a descriptive error.</td><td>Must</td><td>Guest</td></tr>
              <tr><td><code>FR-03</code></td><td>The system shall issue a signed <strong>JWT access token</strong> upon successful login.</td><td>Must</td><td>Guest</td></tr>
              <tr><td><code>FR-04</code></td><td>All non-public endpoints shall require a valid JWT token in the <code>Authorization: Bearer</code> header.</td><td>Must</td><td>All authenticated</td></tr>
              <tr><td><code>FR-05</code></td><td>A registered user shall be able to request deregistration (account deletion).</td><td>Must</td><td>Registered User</td></tr>
              <tr><td><code>FR-06</code></td><td>The system shall <strong>deny deregistration</strong> if the user is currently a Seller (has an active auction) or is the current highest Bidder on any active auction.</td><td>Must</td><td>Registered User</td></tr>
              <tr><td><code>FR-07</code></td><td>On successful registration, the system shall send a <strong>welcome email</strong> via SMTP.</td><td>Should</td><td>System / SMTP</td></tr>
            </tbody>
          </table>

          <h3>5.2 Auction &amp; Item Management</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr><td><code>FR-08</code></td><td>A registered user shall be able to advertise (create) an item for auction, providing at minimum: item name and description.</td><td>Must</td><td>Registered User / Seller</td></tr>
              <tr><td><code>FR-09</code></td><td>A registered user may advertise <strong>multiple items simultaneously</strong>.</td><td>Must</td><td>Registered User / Seller</td></tr>
              <tr><td><code>FR-10</code></td><td>Upon item creation, the system shall <strong>open an auction</strong> with a 5-minute countdown and <strong>broadcast</strong> the new listing to all registered users via Pusher.</td><td>Must</td><td>System / Pusher</td></tr>
              <tr><td><code>FR-11</code></td><td>The system shall expose the current highest bid for each active auction to all registered users in real time.</td><td>Must</td><td>System / Pusher</td></tr>
              <tr><td><code>FR-12</code></td><td>The system shall close an auction exactly 5 minutes after it was opened using a Vercel Cron Job.</td><td>Must</td><td>Cron Scheduler</td></tr>
            </tbody>
          </table>

          <h3>5.3 Bidding</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr><td><code>FR-13</code></td><td>A registered user shall be able to place a bid on any <strong>currently active</strong> auction item.</td><td>Must</td><td>Registered User / Bidder</td></tr>
              <tr><td><code>FR-14</code></td><td>A registered user shall be able to place <strong>as many bids as they wish</strong> on any active auction.</td><td>Must</td><td>Registered User / Bidder</td></tr>
              <tr><td><code>FR-15</code></td><td>When a new highest bid is placed, the system shall immediately <strong>broadcast the updated highest bid</strong> to all registered users via Pusher.</td><td>Must</td><td>System / Pusher</td></tr>
              <tr><td><code>FR-16</code></td><td>Bids that do not exceed the current highest bid shall be accepted but shall not trigger a broadcast (they are stored but are not the leading bid).</td><td>Should</td><td>System</td></tr>
            </tbody>
          </table>

          <h3>5.4 Auction Closure &amp; Winner Determination</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr><td><code>FR-17</code></td><td>At the end of the 5-minute window, the system shall determine the winner as the user with the <strong>highest bid amount</strong>.</td><td>Must</td><td>System</td></tr>
              <tr><td><code>FR-18</code></td><td>If multiple users share the highest bid amount, the <strong>earliest submitted bid</strong> (by server timestamp) shall win.</td><td>Must</td><td>System</td></tr>
              <tr><td><code>FR-19</code></td><td>The system shall notify the <strong>winning bidder</strong> and the <strong>seller</strong> of the auction result via Pusher event and SMTP email.</td><td>Must</td><td>System / Pusher / SMTP</td></tr>
              <tr><td><code>FR-20</code></td><td>If the auction closes with <strong>no valid bids</strong>, the system shall automatically <strong>restart the auction</strong> for another 5-minute cycle. This behaviour repeats <strong>indefinitely</strong> — there is no maximum number of restart cycles. The auction remains alive until at least one valid bid is received.</td><td>Must</td><td>Cron Scheduler / System</td></tr>
              <tr><td><code>FR-21</code></td><td>Each restart cycle shall be a <strong>clean 5-minute window</strong>: a new <code>close_at</code> timestamp is set to <code>now + 5 minutes</code> and the auction status is returned to <code>ACTIVE</code>. No bid state is carried over from the previous cycle. The cron job will evaluate the new window on its next scheduled fire.</td><td>Must</td><td>System</td></tr>
            </tbody>
          </table>

          <h3>5.5 Notifications &amp; Real-Time Events</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr><td><code>FR-22</code></td><td>All registered users shall receive real-time broadcast events for: new auction listed, highest bid changed, auction closed.</td><td>Must</td><td>Pusher / Registered Users</td></tr>
              <tr><td><code>FR-23</code></td><td>The system shall send a winner announcement email to both the winner and the seller upon auction close.</td><td>Must</td><td>SMTP Mailer</td></tr>
              <tr><td><code>FR-24</code></td><td>Email failures shall not block auction workflow — they shall be logged and retried asynchronously.</td><td>Should</td><td>System</td></tr>
              <tr><td><code>FR-32</code></td><td>When a new auction is created, the system shall send a <strong>new auction notification email</strong> to all active registered users (excluding the seller). The email shall include the auction title, seller name, starting price, and closing time.</td><td>Must</td><td>SMTP Mailer / Registered Users</td></tr>
              <tr><td><code>FR-33</code></td><td>When a new bid is placed, the system shall send a <strong>new bid notification email</strong> to the auction creator and all previous bidders on that auction (excluding the user who just placed the bid). The email shall include the auction title, bidder name, current bid amount, total bid count, and closing time.</td><td>Must</td><td>SMTP Mailer / Seller / Bidders</td></tr>
              <tr><td><code>FR-34</code></td><td><strong>Client-side early close trigger.</strong> When a connected client&apos;s countdown reaches zero, it shall immediately call <code>POST /api/auctions/:id/close</code> to process the auction without waiting for the next cron fire (up to 59 seconds). The endpoint must be idempotent and race-safe: only the first caller (whether a client or the cron) shall process the auction; all concurrent callers shall receive a <code>409</code> and update their UI via the Pusher broadcast emitted by the winning caller. If no clients are online, the cron job shall close the auction within its normal 60-second cycle. This requirement does not replace FR-19/FR-20/FR-21 — the cron remains the guaranteed fallback.</td><td>Must</td><td>Auction Detail Page / Cron Scheduler / System</td></tr>
            </tbody>
          </table>

          <h3>5.6 Admin / Backoffice</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr><td><code>FR-25</code></td><td>The system shall provide an authenticated backoffice dashboard accessible only to Admin users.</td><td>Must</td><td>Admin</td></tr>
              <tr><td><code>FR-26</code></td><td>The backoffice shall display all users, active auctions, bid histories, and system logs.</td><td>Must</td><td>Admin</td></tr>
              <tr><td><code>FR-27</code></td><td>The backoffice shall include a test runner panel for executing unit and feature tests.</td><td>Should</td><td>Admin</td></tr>
              <tr><td><code>FR-28</code></td><td>The backoffice auctions page shall support <strong>bulk selection</strong> of auctions via checkboxes, with a bulk action toolbar that can force-cancel active auctions or delete zero-bid auctions in a single operation.</td><td>Should</td><td>Admin</td></tr>
              <tr><td><code>FR-29</code></td><td>The backoffice test panel shall include an <strong>email delivery test</strong> section that allows an admin to send any production email template (NEW_AUCTION, NEW_BID, WINNER, LOSER, RESTARTED) to an arbitrary address to verify SMTP configuration end-to-end.</td><td>Should</td><td>Admin</td></tr>
              <tr><td><code>FR-30</code></td><td>The cron endpoint shall be authenticated using the <code>Authorization: Bearer &lt;CRON_SECRET&gt;</code> header, as sent natively by Vercel Cron — not a custom <code>x-cron-secret</code> header.</td><td>Must</td><td>Cron Scheduler</td></tr>
              <tr><td><code>FR-31</code></td><td>The backoffice overview shall include a <strong>manual cron trigger</strong> button that executes the auction-close cron logic on demand without requiring the real Vercel Cron secret, using admin authentication instead.</td><td>Should</td><td>Admin</td></tr>
            </tbody>
          </table>

          <h3>5.7 Backoffice Settings &amp; Operational Controls</h3>
          <table>
            <thead>
              <tr><th>ID</th><th>Requirement</th><th>Priority</th><th>Actor</th></tr>
            </thead>
            <tbody>
              <tr>
                <td><code>FR-28</code></td>
                <td>The backoffice shall provide a <strong>Settings panel</strong> accessible to Admin users only, consolidating environment configuration, database operations, and system tooling in one place.</td>
                <td>Must</td>
                <td>Admin</td>
              </tr>
              <tr>
                <td><code>FR-29</code></td>
                <td>The Settings panel shall display a <strong>live environment variable status board</strong> listing every required env var, whether it is set or unset, and its category (Auth, Database, Pusher, SMTP, Cron). Actual secret values must never be revealed — only presence/absence is shown.</td>
                <td>Must</td>
                <td>Admin / System</td>
              </tr>
              <tr>
                <td><code>FR-30</code></td>
                <td>The Settings panel shall display a <strong>database health and migration status table</strong> showing: each migration file name, whether it has been applied, the applied timestamp, and current row counts for every table (<code>users</code>, <code>auctions</code>, <code>bids</code>, <code>email_log</code>).</td>
                <td>Must</td>
                <td>Admin / System</td>
              </tr>
              <tr>
                <td><code>FR-31</code></td>
                <td>The Settings panel shall allow an Admin to <strong>run pending migrations</strong> against the connected Neon database directly from the UI via a single &quot;Run Migrations&quot; action.</td>
                <td>Must</td>
                <td>Admin</td>
              </tr>
              <tr>
                <td><code>FR-32</code></td>
                <td>The Settings panel shall allow an Admin to <strong>reset the database</strong> (drop and re-create all tables) via a confirmed destructive action. A confirmation prompt requiring the admin to type a passphrase must precede execution.</td>
                <td>Should</td>
                <td>Admin</td>
              </tr>
              <tr>
                <td><code>FR-33</code></td>
                <td>The Settings panel shall allow an Admin to <strong>execute any script file</strong> from the <code>/scripts</code> directory via a dropdown selector and &quot;Run Script&quot; button. Output (stdout/stderr) shall be streamed back and displayed in a live log console.</td>
                <td>Should</td>
                <td>Admin</td>
              </tr>
              <tr>
                <td><code>FR-34</code></td>
                <td>The <strong>Test Runner panel</strong> in the backoffice shall support two execution modes: <strong>Sandbox</strong> (uses an isolated test database; no production data is touched) and <strong>Live</strong> (runs read-only feature tests against the live database with explicit admin confirmation).</td>
                <td>Must</td>
                <td>Admin</td>
              </tr>
              <tr>
                <td><code>FR-35</code></td>
                <td>The Test Runner shall allow the Admin to select which suite to execute: <strong>Unit Tests only</strong>, <strong>Feature Tests only</strong>, or <strong>All Tests</strong>.</td>
                <td>Must</td>
                <td>Admin</td>
              </tr>
              <tr>
                <td><code>FR-36</code></td>
                <td>Test results shall be displayed in real time as each test passes or fails, with a summary of total passed, failed, and skipped counts, plus any error stack traces for failed tests. Results shall persist until the next run.</td>
                <td>Must</td>
                <td>Admin / System</td>
              </tr>
              <tr>
                <td><code>FR-37</code></td>
                <td>All Settings and DB operations (migrate, reset, run script) shall be <strong>audit-logged</strong> — recording the admin user ID, action performed, timestamp, and outcome — stored in a dedicated <code>admin_audit_log</code> table.</td>
                <td>Should</td>
                <td>System</td>
              </tr>
              <tr>
                <td><code>FR-39</code></td>
                <td>
                  <strong>Auction item image.</strong> When creating a new auction listing, the seller may optionally upload a single image of the item. The image is stored in Vercel Blob (public access) and its URL is persisted in the <code>auctions.image_url</code> column. The upload occurs via <code>POST /api/auctions/upload-image</code> (auth-protected) before the auction record is created. Allowed types: JPEG, PNG, WebP, GIF; max size 5 MB. The image must be displayed on the auction detail page and as a thumbnail on the auction listing page.
                </td>
                <td>Must</td>
                <td>Seller / Vercel Blob / System</td>
              </tr>
              <tr>
                <td><code>FR-40</code></td>
                <td>
                  <strong>Scheduled auction start.</strong> When creating a new auction listing, the seller may choose to schedule the auction to start at a future date and time instead of immediately. Auctions with a future <code>scheduled_start_at</code> are created with status <code>SCHEDULED</code> and no <code>close_at</code>. The Vercel Cron job (running every minute) activates them when <code>scheduled_start_at &lt;= NOW()</code>: sets status to <code>ACTIVE</code> and <code>close_at = NOW() + 5 minutes</code>. Bidding is not permitted on <code>SCHEDULED</code> auctions. The UI must display the pending start time on the detail page and a &quot;Scheduled&quot; badge on the listing page.
                </td>
                <td>Must</td>
                <td>Seller / Cron Scheduler / System</td>
              </tr>
              <tr>
                <td><code>FR-38</code></td>
                <td>
                  The system shall expose a <strong>first-run setup wizard</strong> that automatically appears as a modal overlay on the landing page when the database has not yet been initialised (i.e. no <code>schema_migrations</code> table exists).
                  The wizard shall collect three pieces of information in a single 3-step flow:
                  <ol>
                    <li><strong>JWT secret verification</strong> — the operator enters the value of <code>JWT_SECRET</code> set in the server environment. The client calls <code>POST /api/setup/verify-secret</code>; the server compares the submitted value against the real secret using a constant-time comparison and returns a signed <em>setup token</em> valid for 15 minutes. This proves the operator has server-level access without revealing the secret to the browser.</li>
                    <li><strong>Run migrations</strong> — using the setup token, the wizard calls <code>POST /api/setup/migrate</code> which runs all pending SQL migration files and returns per-file status. No admin JWT is required; the setup token is the sole gate.</li>
                    <li><strong>Create first admin</strong> — the operator provides a name, email, and password. The wizard calls <code>POST /api/setup/create-admin</code> (setup-token gated) which inserts the user with <code>role = &apos;admin&apos;</code> and returns a signed JWT. The wizard stores the JWT as an httpOnly cookie and redirects the operator to <code>/backoffice</code>.</li>
                  </ol>
                  Once a <code>schema_migrations</code> table exists and at least one admin user exists, <code>GET /api/setup/status</code> returns <code>{'{'}{"needed: false{'}'}"}</code> and the wizard never appears again. The setup endpoints are permanently disabled once setup is complete (return <code>409 SETUP_ALREADY_COMPLETE</code>).
                </td>
                <td>Must</td>
                <td>System / Operator</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* ────────────────────���────────────────────────────────────────── */}
        {/* 6. Non-Functional Requirements                                  */}
        {/* ───────────────────────────────────��────────────────────────��── */}
        <section id="nonfunctional">
          <h2>6. Non-Functional Requirements</h2>
          <table>
            <thead>
              <tr><th>ID</th><th>Category</th><th>Requirement</th><th>Metric / Target</th></tr>
            </thead>
            <tbody>
              <tr><td><code>NFR-01</code></td><td>Performance</td><td>API endpoints shall respond within acceptable latency under normal load.</td><td>p95 &lt; 300 ms</td></tr>
              <tr><td><code>NFR-02</code></td><td>Real-Time</td><td>Bid broadcast events shall be delivered to connected clients with minimal latency after server acknowledgement.</td><td>&lt; 500 ms end-to-end</td></tr>
              <tr><td><code>NFR-03</code></td><td>Scalability</td><td>The system shall be stateless (serverless) to enable horizontal scaling.</td><td>Zero shared in-process state</td></tr>
              <tr><td><code>NFR-04</code></td><td>Reliability</td><td>Auction timer accuracy shall be ensured by the Cron job scheduler, not client-side timers.</td><td>±1 second accuracy</td></tr>
              <tr><td><code>NFR-05</code></td><td>Data Integrity</td><td>All bid and auction state mutations shall be performed within ACID-compliant database transactions.</td><td>No partial writes permitted</td></tr>
              <tr><td><code>NFR-06</code></td><td>Security</td><td>Passwords shall be hashed using bcrypt with a cost factor ≥ 12.</td><td>bcrypt rounds ≥ 12</td></tr>
              <tr><td><code>NFR-07</code></td><td>Security</td><td>JWT tokens shall have an expiry time and be validated on every request via auth middleware.</td><td>Expiry ≤ 24 hours</td></tr>
              <tr><td><code>NFR-08</code></td><td>Security</td><td>All database queries shall use parameterised statements to prevent SQL injection.</td><td>Zero raw string interpolation</td></tr>
              <tr><td><code>NFR-09</code></td><td>Maintainability</td><td>Every module, function, and API endpoint shall carry JSDoc documentation.</td><td>100% public API coverage</td></tr>
              <tr><td><code>NFR-10</code></td><td>Testability</td><td>Core business logic shall achieve a minimum unit test coverage threshold.</td><td>≥ 80% line coverage</td></tr>
              <tr><td><code>NFR-11</code></td><td>Observability</td><td>All errors shall be logged with context (user ID, route, timestamp) to the server log sink.</td><td>Structured JSON logs</td></tr>
              <tr><td><code>NFR-12</code></td><td>Standards</td><td>The REST API shall follow the RESTful architectural constraints (stateless, resource-oriented, proper HTTP verbs and status codes).</td><td>RFC 7231 compliance</td></tr>
              <tr><td><code>NFR-13</code></td><td>Security</td><td>The environment variable status board shall display only the <em>presence</em> of a variable (set / unset). Secret values shall never be returned by any API endpoint, even to Admin users.</td><td>Zero secret leakage via API</td></tr>
              <tr><td><code>NFR-14</code></td><td>Safety</td><td>Destructive database operations (reset, drop) shall require a two-step confirmation — an initial request and an explicit passphrase confirmation — before execution is permitted.</td><td>Zero accidental data loss</td></tr>
              <tr><td><code>NFR-15</code></td><td>Testability</td><td>The Sandbox test execution mode must never read from or write to the production Neon database. It shall use a separate <code>TEST_DATABASE_URL</code> environment variable pointing to an isolated database or schema.</td><td>Complete production isolation</td></tr>
            </tbody>
          </table>
        </section>

        {/* ────────────────────��────────────────────────────────────────── */}
        {/* 7. Use Case Catalogue                                           */}
        {/* ──────────────────────────────────────────────────────────������─── */}
        <section id="usecases">
          <h2>7. Use Case Catalogue</h2>
          <p>Each use case follows the format: <strong>ID · Name · Primary Actor · Preconditions · Main Flow · Alternate/Exception Flows</strong>.</p>

          <h3>UC-01 · Register as a User</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Guest</li>
            <li><strong>Preconditions:</strong> Guest has no existing account.</li>
            <li><strong>Main Flow:</strong> Guest submits name + password → System validates uniqueness → Password hashed → User record created → JWT issued → Welcome email sent.</li>
            <li><strong>Alt Flow A:</strong> Name already exists → System returns <code>409 Conflict</code> with descriptive message.</li>
            <li><strong>Alt Flow B:</strong> Validation fails (empty name, weak password) → System returns <code>400 Bad Request</code> with field-level errors.</li>
          </ul>

          <h3>UC-02 · Login</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Registered User</li>
            <li><strong>Preconditions:</strong> User is registered.</li>
            <li><strong>Main Flow:</strong> User submits name + password → System verifies bcrypt hash → JWT token issued and returned.</li>
            <li><strong>Alt Flow A:</strong> Invalid credentials → <code>401 Unauthorized</code>.</li>
          </ul>

          <h3>UC-03 · Deregister (Delete Account)</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Registered User</li>
            <li><strong>Preconditions:</strong> User is authenticated.</li>
            <li><strong>Main Flow:</strong> User requests account deletion → System checks for active seller/bidder status → None found → Account deleted.</li>
            <li><strong>Alt Flow A:</strong> User has an active auction → <code>403 Forbidden</code> with reason <em>&quot;Active auction in progress as seller&quot;</em>.</li>
            <li><strong>Alt Flow B:</strong> User is highest bidder on active auction → <code>403 Forbidden</code> with reason <em>&quot;Currently leading bid on active auction&quot;</em>.</li>
          </ul>

          <h3>UC-04 · List Item for Auction</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Registered User (becomes Seller)</li>
            <li><strong>Preconditions:</strong> User is authenticated.</li>
            <li><strong>Main Flow:</strong> User submits item details → System validates → Item saved → Auction record created (status: <code>ACTIVE</code>, close_at = now + 5 min) → Pusher event <code>auction:new</code> broadcast to all users → Cron job registered.</li>
          </ul>

          <h3>UC-05 · Place a Bid</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Registered User (becomes Bidder if leading)</li>
            <li><strong>Preconditions:</strong> User authenticated; auction is <code>ACTIVE</code>.</li>
            <li><strong>Main Flow:</strong> User submits bid amount for item → System validates (auction active, positive amount) → Bid saved in DB within transaction → If new highest: Pusher event <code>auction:bid_updated</code> broadcast to all users.</li>
            <li><strong>Alt Flow A:</strong> Auction is closed → <code>409 Conflict</code> — <em>&quot;Auction has ended&quot;</em>.</li>
          </ul>

          <h3>UC-06 · Close Auction (System / Cron)</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Cron Scheduler</li>
            <li><strong>Preconditions:</strong> Auction close_at timestamp ≤ now.</li>
            <li><strong>Main Flow:</strong> Cron fires → System queries all auctions past close_at → For each: determine winner → Notify winner + seller via Pusher + SMTP → Update auction status to <code>CLOSED</code>.</li>
            <li><strong>Alt Flow A (no bids — repeats indefinitely):</strong> No bids exist → Auction status set to <code>RESTARTING</code> → New <code>close_at</code> = now + 5 min → Status set back to <code>ACTIVE</code> → Pusher event <code>auction:restarted</code> broadcast to all registered users → On the next cron fire, if still no bids, Alt Flow A executes again. This loop has no exit condition other than receiving at least one valid bid.</li>
          </ul>

          <h3>UC-07 · Admin Views Dashboard</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Admin</li>
            <li><strong>Preconditions:</strong> Admin is authenticated with admin role JWT claim.</li>
            <li><strong>Main Flow:</strong> Admin navigates to <code>/backoffice</code> → Backoffice renders user list, auction list, bid history, system events log.</li>
          </ul>

          <h3>UC-08 · Admin Manages System Settings</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Admin</li>
            <li><strong>Preconditions:</strong> Admin is authenticated. Application is deployed on Vercel.</li>
            <li><strong>Main Flow:</strong> Admin navigates to <code>/backoffice/settings</code> → System displays env var status board (all required vars, set/unset indicator, category) → Admin views DB migration table (file name, applied, timestamp, row counts) → Admin clicks &quot;Run Migrations&quot; → System executes pending SQL files in order within transactions → Results streamed back to UI → Audit log entry created.</li>
            <li><strong>Alt Flow A — Reset Database:</strong> Admin clicks &quot;Reset Database&quot; → UI shows danger confirmation modal → Admin types passphrase → System drops and re-creates all tables → Audit log entry created with admin ID and timestamp.</li>
            <li><strong>Alt Flow B — Run Script:</strong> Admin selects a script from the <code>/scripts</code> directory dropdown → Clicks &quot;Run Script&quot; → System executes the selected SQL/JS file → stdout/stderr streamed back to a live log console in the UI → Audit log entry created.</li>
            <li><strong>Exception Flow:</strong> Migration or script fails mid-execution → System rolls back the transaction → Error message and stack trace displayed in UI → Audit log entry records failure. No partial state changes are committed.</li>
          </ul>

          <h3>UC-09 · Admin Runs Tests</h3>
          <ul>
            <li><strong>Primary Actor:</strong> Admin</li>
            <li><strong>Preconditions:</strong> Admin is authenticated. Test environment variables (<code>TEST_DATABASE_URL</code>) are set for Sandbox mode.</li>
            <li><strong>Main Flow:</strong> Admin navigates to <code>/backoffice/tests</code> → Selects suite (Unit / Feature / All) and execution mode (Sandbox / Live) → Clicks &quot;Run Tests&quot; → System calls <code>POST /api/admin/tests/run</code> → Vitest spawns in the selected mode → Test results stream back to UI in real time (each test pass/fail shown as it completes) → Final summary shows total passed, failed, skipped, and duration → Results persisted until next run.</li>
            <li><strong>Alt Flow A — Live mode:</strong> Admin selects &quot;Live&quot; mode → Additional confirmation dialog warns &quot;This will run tests against production data. Only read-only tests are permitted in Live mode.&quot; → Admin confirms → Tests execute against production DB with read-only queries only.</li>
            <li><strong>Alt Flow B — Test failure:</strong> One or more tests fail → Failed test rows highlighted in red → Error message and stack trace shown inline → Summary badge shows &quot;X tests failed&quot; in red → Admin can re-run individual suites.</li>
          </ul>
        </section>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 8. Business Rules                                               */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="business-rules">
          <h2>8. Business Rules</h2>
          <table>
            <thead>
              <tr><th>ID</th><th>Rule</th><th>Rationale</th></tr>
            </thead>
            <tbody>
              <tr><td><code>BR-01</code></td><td>User names must be globally unique within the AS.</td><td>Specified in protocol: &quot;An end-user has a unique Name.&quot;</td></tr>
              <tr><td><code>BR-02</code></td><td>An auction window is always exactly 5 minutes.</td><td>Protocol: &quot;Auctions for an item are open during 5 minutes.&quot;</td></tr>
              <tr><td><code>BR-03</code></td><td>A user cannot deregister if they are the active seller on any open auction.</td><td>Protocol: &quot;denied deregistration if she/he is currently offering an item.&quot;</td></tr>
              <tr><td><code>BR-04</code></td><td>A user cannot deregister if they hold the highest bid on any open auction.</td><td>Protocol: &quot;active in bidding... currently leading with the highest bid.&quot;</td></tr>
              <tr><td><code>BR-05</code></td><td>Tie-breaking is resolved by earliest server-received timestamp, not client timestamp.</td><td>Protocol: &quot;the first bid to reach the AS wins.&quot; Server clock is authoritative.</td></tr>
              <tr><td><code>BR-06</code></td><td>An auction with zero bids at close must restart automatically and <strong>indefinitely</strong> — each empty cycle produces another 5-minute cycle; no human intervention is required and there is no upper bound on the number of cycles.</td><td>Protocol: &quot;the AS restarts the bidding process for another period of 5 minutes.&quot; The word <em>another</em> implies the process is repeatable without limit.</td></tr>
              <tr><td><code>BR-07</code></td><td>A user may bid on their own item (protocol does not prohibit self-bidding).</td><td>No restriction stated in the specification.</td></tr>
              <tr><td><code>BR-08</code></td><td>A user may submit multiple bids on the same item without restriction.</td><td>Protocol: &quot;An end-user can bid as many times as she/he wishes.&quot;</td></tr>
              <tr><td><code>BR-09</code></td><td>Real-time broadcasts of highest bid changes go to <em>all registered users</em>, not just participants.</td><td>Protocol: &quot;any change in the current highest bid is sent to all registered end-users.&quot;</td></tr>
              <tr><td><code>BR-10</code></td><td>New auction listings are broadcast to all registered users immediately upon creation.</td><td>Protocol: &quot;broadcasting of the information to all registered end-users.&quot;</td></tr>
            </tbody>
          </table>
        </section>

        {/* ─────────────────────────────────────────────────────────────── */}
        {/* 9. Constraints & Assumptions                                    */}
        {/* ─────────────────────────────────────────────────────���───────── */}
        <section id="constraints">
          <h2>9. Constraints &amp; Assumptions</h2>

          <h3>9.1 Technical Constraints</h3>
          <ul>
            <li><strong>Language:</strong> JavaScript (not TypeScript) for all application code per project mandate.</li>
            <li><strong>Framework:</strong> Next.js 15 App Router only — no custom Express server.</li>
            <li><strong>Database:</strong> Neon PostgreSQL — raw SQL with parameterised queries; no ORM.</li>
            <li><strong>Real-Time:</strong> Pusher Channels — WebSocket abstraction managed externally.</li>
            <li><strong>Scheduling:</strong> Vercel Cron Jobs — minimum granularity is 1 minute; the 5-minute auction timer will be enforced via DB timestamps checked by cron every minute.</li>
            <li><strong>Auth:</strong> JWT tokens only — no session cookies, no OAuth.</li>
            <li><strong>Email:</strong> SMTP only — provider TBD (e.g. Resend, SendGrid, or self-hosted).</li>
          </ul>

          <h3>9.2 Business Constraints</h3>
          <ul>
            <li>The system must be operational as a SaaS product — multi-user, cloud-hosted.</li>
            <li>All documentation must be readable by both technical and non-technical stakeholders.</li>
          </ul>

          <h3>9.3 Assumptions</h3>
          <ul>
            <li>All users access the AS through a web browser (no native mobile client in Phase 1).</li>
            <li>The server clock is the single source of truth for all timestamps.</li>
            <li>Pusher handles WebSocket connection reliability; the AS does not implement its own WebSocket server.</li>
            <li>Vercel Cron Jobs fire within ±1 second of their scheduled time under normal platform conditions.</li>
            <li>Bid amounts are non-negative numbers; currency unit and minimum increment rules are deferred to Phase 2.</li>
            <li>Items do not have a reserve price in Phase 1.</li>
            <li>The &quot;highest bid&quot; at restart is reset — the new cycle starts fresh with no leading bid.</li>
          </ul>
        </section>

        {/* ─────────────────────────────────────────────────────���───────── */}
        {/* 10. Acceptance Criteria                                         */}
        {/* ─────────────────────────────────────────────────────────────── */}
        <section id="acceptance">
          <h2>10. Acceptance Criteria</h2>
          <p>
            The following acceptance criteria define the <strong>Definition of Done (DoD)</strong> for
            Phase 01 of the SDLC. All criteria must be verifiable by automated tests or manual
            validation in the staging environment.
          </p>
          <table>
            <thead>
              <tr><th>AC-ID</th><th>Given</th><th>When</th><th>Then</th><th>Maps To</th></tr>
            </thead>
            <tbody>
              <tr>
                <td><code>AC-01</code></td>
                <td>A guest with a unique name</td>
                <td>submits a valid registration request</td>
                <td>Account is created, JWT returned, welcome email sent</td>
                <td>FR-01, FR-03, FR-07</td>
              </tr>
              <tr>
                <td><code>AC-02</code></td>
                <td>A guest with a duplicate name</td>
                <td>submits registration</td>
                <td>System returns <code>409</code> with message identifying the conflict</td>
                <td>FR-02</td>
              </tr>
              <tr>
                <td><code>AC-03</code></td>
                <td>A registered user who is a Seller</td>
                <td>requests deregistration</td>
                <td>System returns <code>403</code> — deregistration denied</td>
                <td>FR-06, BR-03</td>
              </tr>
              <tr>
                <td><code>AC-04</code></td>
                <td>A registered user who is the highest Bidder</td>
                <td>requests deregistration</td>
                <td>System returns <code>403</code> — deregistration denied</td>
                <td>FR-06, BR-04</td>
              </tr>
              <tr>
                <td><code>AC-05</code></td>
                <td>A registered user creates an item</td>
                <td>auction is created</td>
                <td>All registered users receive <code>auction:new</code> Pusher event within 500 ms</td>
                <td>FR-10, NFR-02</td>
              </tr>
              <tr>
                <td><code>AC-06</code></td>
                <td>A registered user places a bid exceeding the current highest</td>
                <td>bid is accepted</td>
                <td>All registered users receive <code>auction:bid_updated</code> event within 500 ms</td>
                <td>FR-15, NFR-02</td>
              </tr>
              <tr>
                <td><code>AC-07</code></td>
                <td>5 minutes elapse with valid bids</td>
                <td>Cron fires</td>
                <td>Winner is determined, notified by Pusher + email; auction status is <code>CLOSED</code></td>
                <td>FR-12, FR-17, FR-19</td>
              </tr>
              <tr>
                <td><code>AC-08</code></td>
                <td>5 minutes elapse with no bids (first cycle, second cycle, and every subsequent cycle)</td>
                <td>Cron fires on each cycle</td>
                <td>Auction restarts for another 5 minutes on every empty cycle without limit; <code>auction:restarted</code> event is broadcast on each restart; the auction is only closed when a winning bid is found</td>
                <td>FR-20, FR-21, BR-06</td>
              </tr>
              <tr>
                <td><code>AC-09</code></td>
                <td>Two users share the same highest bid amount</td>
                <td>auction closes</td>
                <td>User who submitted the bid <em>earliest</em> (server timestamp) is declared winner</td>
                <td>FR-18, BR-05</td>
              </tr>
              <tr>
                <td><code>AC-10</code></td>
                <td>An unauthenticated request hits any protected endpoint</td>
                <td>no JWT provided</td>
                <td>System returns <code>401 Unauthorized</code></td>
                <td>FR-04, NFR-07</td>
              </tr>
              <tr>
                <td><code>AC-11</code></td>
                <td>Admin opens the Settings panel</td>
                <td>environment variables are checked</td>
                <td>Each required env var shows a green &quot;Set&quot; or red &quot;Missing&quot; indicator; no secret values are visible in the response payload</td>
                <td>FR-29, NFR-13</td>
              </tr>
              <tr>
                <td><code>AC-12</code></td>
                <td>Admin clicks &quot;Run Migrations&quot; with pending migration files</td>
                <td>API executes the scripts</td>
                <td>All pending migrations are applied in order within transactions; migration status table updates to show each as &quot;Applied&quot; with timestamp; audit log row is written</td>
                <td>FR-30, FR-31, FR-37</td>
              </tr>
              <tr>
                <td><code>AC-13</code></td>
                <td>Admin initiates database reset without entering the correct passphrase</td>
                <td>reset API is called</td>
                <td>System rejects the request with <code>403 Forbidden</code>; no database changes are made</td>
                <td>FR-32, NFR-14</td>
              </tr>
              <tr>
                <td><code>AC-14</code></td>
                <td>Admin runs the Unit Test suite in Sandbox mode</td>
                <td>tests execute</td>
                <td>Tests run against <code>TEST_DATABASE_URL</code> only; production database is untouched; results stream to the UI in real time showing pass/fail per test; final summary is displayed</td>
                <td>FR-34, FR-35, FR-36, NFR-15</td>
              </tr>
            </tbody>
          </table>

          <h3>In-App Notification Requirements (v1.7.0)</h3>
          <table>
            <thead><tr><th>ID</th><th>Requirement</th><th>Priority</th></tr></thead>
            <tbody>
              <tr>
                <td><code>FR-41</code></td>
                <td>The system shall persist every notification event (new auction, new bid, auction won, auction lost, auction restarted, auction activated) as a row in the <code>notifications</code> table scoped to each recipient user. Notifications must not be deleted when read — they are a permanent history.</td>
                <td>Must Have</td>
              </tr>
              <tr>
                <td><code>FR-42</code></td>
                <td>The system shall deliver in-app notifications in real time via Pusher on a per-user private channel (<code>private-user-{'{userId}'}</code>). The client subscribes using the existing <code>POST /api/pusher/auth</code> endpoint. Notifications must appear in the bell dropdown and full-page notification centre without a page refresh.</td>
                <td>Must Have</td>
              </tr>
              <tr>
                <td><code>FR-43</code></td>
                <td>Users shall be able to mark individual notifications or all notifications as read via <code>POST /api/notifications/read</code>. The unread badge count on the notification bell must update immediately via optimistic SWR mutation. Read state is persisted in the <code>is_read</code> column.</td>
                <td>Must Have</td>
              </tr>
              <tr>
                <td><code>FR-44</code></td>
                <td>The notification system shall be the single dispatch point for all user-facing events — both in-app and email channels are triggered through <code>notificationService.js</code>. Direct calls to <code>mailService.js</code> from route handlers or cron jobs are not permitted; all trigger points must import from <code>notificationService.js</code> only.</td>
                <td>Must Have</td>
              </tr>
            </tbody>
          </table>

          <blockquote>
            <strong>Current Status:</strong> Phase 01 requirements v1.7.0 — FR-41 through FR-44 added for the centralised in-app notification system.
            Phase 02 — System Design is active. Phase 03 — Implementation Plan is written and in progress.
            See <a href="/docs/implementation" className="text-[var(--brand)] underline underline-offset-2">Phase 03 — Implementation Plan</a> for the full breakdown.
          </blockquote>
        </section>

      </article>

      {/* ── Table of Contents (right rail) ── */}
      <DocToc items={toc} />
    </div>
  )
}
