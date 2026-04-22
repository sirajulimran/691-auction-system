import DocToc from '@/components/docs/DocToc'

/**
 * SystemDesignPage — Phase 02: System Design
 *
 * This document defines the full technical blueprint for the AuctionCloud
 * Auction System (AS). It covers:
 *
 *  1.  Document Overview & Change Log
 *  2.  High-Level Architecture
 *  3.  Folder & Module Structure
 *  4.  Database Design — ERD & Table Schemas
 *  5.  Migration Strategy
 *  6.  REST API Contract — all endpoints
 *  7.  JWT Authentication Flow
 *  8.  Middleware Guards (Auth Guard / Guest Guard)
 *  9.  Real-Time Event Topology (Pusher)
 * 10.  Vercel Cron Job Strategy
 * 11.  SMTP Mail System Design
 * 12.  Error Handling & Response Envelope
 * 13.  Request Validation Strategy
 * 14.  Testing Architecture
 * 15.  Data Flow Diagrams (Bid Lifecycle & Auction Lifecycle)
 */

const toc = [
  { id: 'overview',       label: '1. Document Overview'             },
  { id: 'architecture',   label: '2. High-Level Architecture'       },
  { id: 'folder',         label: '3. Folder & Module Structure'     },
  { id: 'database',       label: '4. Database Design (ERD)'         },
  { id: 'migrations',     label: '5. Migration Strategy'            },
  { id: 'api',            label: '6. REST API Contract'             },
  { id: 'auth',           label: '7. JWT Authentication Flow'       },
  { id: 'guards',         label: '8. Middleware Guards'             },
  { id: 'pusher',         label: '9. Real-Time Event Topology'      },
  { id: 'cron',           label: '10. Vercel Cron Strategy'         },
  { id: 'mail',           label: '11. SMTP Mail System'             },
  { id: 'errors',         label: '12. Error Handling'               },
  { id: 'validation',     label: '13. Request Validation'           },
  { id: 'testing',        label: '14. Testing Architecture'         },
  { id: 'dataflow',       label: '15. Data Flow Diagrams'           },
  { id: 'envvars',        label: '16. Environment Variables'        },
  { id: 'settings',       label: '17. Backoffice Settings Design'   },
  { id: 'testrunner',     label: '18. Test Runner Design'           },
  { id: 'setup-wizard',  label: '19. Bootstrap Setup Wizard'       },
]

/* ─── small presentational helpers ──────────────────────────────── */

/** Renders a coloured HTTP method badge */
function Method({ m }) {
  const colours = {
    GET:    'bg-sky-500/10 text-sky-400 border-sky-500/20',
    POST:   'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    PUT:    'bg-amber-500/10 text-amber-400 border-amber-500/20',
    PATCH:  'bg-orange-500/10 text-orange-400 border-orange-500/20',
    DELETE: 'bg-red-500/10 text-red-400 border-red-500/20',
  }
  return (
    <span className={`inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${colours[m] ?? ''}`}>
      {m}
    </span>
  )
}

/** Auth required badge */
function Auth({ required = true }) {
  return required
    ? <span className="inline-block font-mono text-[10px] px-2 py-0.5 rounded border bg-[var(--brand-glow)] text-[var(--brand)] border-[var(--brand)]/30">JWT</span>
    : <span className="inline-block font-mono text-[10px] px-2 py-0.5 rounded border bg-[var(--surface)] text-[var(--muted-foreground)] border-[var(--border)]">Public</span>
}

/** A single API endpoint block */
function Endpoint({ method, path, auth = true, summary, request, response, errors, notes }) {
  return (
    <div className="border border-[var(--border)] rounded-lg mb-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 bg-[var(--surface)] border-b border-[var(--border)]">
        <Method m={method} />
        <code className="text-sm font-mono text-foreground flex-1">{path}</code>
        <Auth required={auth} />
      </div>
      {/* Body */}
      <div className="p-4 space-y-4">
        <p className="text-sm text-[var(--muted-foreground)]">{summary}</p>

        {request && (
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--muted-foreground)] mb-2">Request</p>
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th className="text-left py-1.5 px-3 bg-[var(--surface)] border border-[var(--border)] font-semibold text-foreground">Field</th>
                  <th className="text-left py-1.5 px-3 bg-[var(--surface)] border border-[var(--border)] font-semibold text-foreground">Type</th>
                  <th className="text-left py-1.5 px-3 bg-[var(--surface)] border border-[var(--border)] font-semibold text-foreground">Required</th>
                  <th className="text-left py-1.5 px-3 bg-[var(--surface)] border border-[var(--border)] font-semibold text-foreground">Rules / Notes</th>
                </tr>
              </thead>
              <tbody>
                {request.map((r, i) => (
                  <tr key={i}>
                    <td className="py-1.5 px-3 border border-[var(--border)] text-[var(--brand)] font-mono">{r.field}</td>
                    <td className="py-1.5 px-3 border border-[var(--border)] text-[var(--muted-foreground)] font-mono">{r.type}</td>
                    <td className="py-1.5 px-3 border border-[var(--border)] text-[var(--muted-foreground)]">{r.required ? 'Yes' : 'No'}</td>
                    <td className="py-1.5 px-3 border border-[var(--border)] text-[var(--muted-foreground)]">{r.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {response && (
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--muted-foreground)] mb-2">Response Shape</p>
            <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto whitespace-pre-wrap">
              {response}
            </pre>
          </div>
        )}

        {errors && (
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--muted-foreground)] mb-2">Error Codes</p>
            <div className="flex flex-wrap gap-2">
              {errors.map((e) => (
                <span key={e} className="font-mono text-[11px] px-2 py-0.5 rounded border border-red-500/20 bg-red-500/10 text-red-400">{e}</span>
              ))}
            </div>
          </div>
        )}

        {notes && (
          <blockquote className="border-l-2 border-[var(--brand)]/40 pl-3 text-xs text-[var(--muted-foreground)] italic">
            {notes}
          </blockquote>
        )}
      </div>
    </div>
  )
}

/* ─── page ───────────────────────────────────────────────────────── */

export default function SystemDesignPage() {
  return (
    <div className="flex gap-10">
      <article className="flex-1 min-w-0 doc-content">

        {/* Breadcrumb */}
        <p className="text-xs font-mono text-[var(--muted-foreground)] mb-4">
          docs / <span className="text-[var(--brand)]">design</span>
        </p>

        {/* Title block */}
        <h1>System Design</h1>
        <div className="flex flex-wrap items-center gap-3 mt-3 mb-8">
          <span className="text-xs font-mono px-2 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            Phase 02 — Approved
          </span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Version 1.9.0</span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Last updated: 2026-04-22</span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Depends on: Phase 01 v1.5.0</span>
        </div>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 1. Document Overview                                       */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="overview">
          <h2>1. Document Overview</h2>
          <p>
            This document is the <strong>System Design Specification (SDS)</strong> for the AuctionCloud
            Auction System. It translates every requirement captured in Phase 01 into a concrete
            technical blueprint that engineers can implement directly. Every design decision is
            traceable to one or more <code>FR-XX</code> / <code>NFR-XX</code> identifiers.
          </p>
          <blockquote>
            <strong>Audience:</strong> Software engineers, database administrators, DevOps, QA engineers,
            and technical leads. Non-technical stakeholders may read Sections 2, 7, and 15 for a
            system overview without deep technical detail.
          </blockquote>

          <h3>1.1 Change Log</h3>
          <table>
            <thead><tr><th>Version</th><th>Date</th><th>Author</th><th>Change</th></tr></thead>
            <tbody>
              <tr><td><code>1.0.0</code></td><td>2026-04-17</td><td>Engineering Team</td><td>Initial system design baseline derived from Phase 01 v1.1.0</td></tr>
              <tr><td><code>1.1.0</code></td><td>2026-04-17</td><td>Engineering Team</td><td>CR-002: added settings panel, DB ops, env var board, test runner design (§16–§19)</td></tr>
              <tr><td><code>1.2.0</code></td><td>2026-04-18</td><td>Engineering Team</td><td>Bug-fix clarifications: (1) migration runner splits SQL on <code>;</code> with dollar-quote awareness, not per-file; (2) middleware must use <code>jose</code> not <code>jsonwebtoken</code> (Edge Runtime); (3) auth cookie must be <code>SameSite=None; Secure</code> for iframe/preview environments; (4) response helpers renamed to <code>jsonSuccess</code>/<code>jsonError</code>/<code>jsonFromAppError</code> — route handlers must never return bare envelope objects</td></tr>
              <tr><td><code>1.3.0</code></td><td>2026-04-18</td><td>Engineering Team</td><td>Test-suite corrections: (1) <code>createAuctionSchema</code> uses <code>starting_price</code> (snake_case, matches DB column) not <code>startingPrice</code>; (2) <code>withAuth</code> uses <code>AUTH_MISSING</code> (not <code>AUTH_REQUIRED</code>) for missing-token 401; (3) error code table §12.3 corrected to match actual <code>lib/errors.js</code> constants; (4) validate helper returns <code>{"{ ok, data | errors }"}</code> discriminated union; (5) Neon <code>NUMERIC</code> columns are returned as decimal strings (e.g. <code>&apos;200.00&apos;</code>) — comparisons must use <code>Number()</code> coercion; (6) Vitest <code>vi.mock()</code> factory is hoisted before variable declarations — use <code>vi.hoisted()</code> for mock refs shared with tests</td></tr>
              <tr><td><code>1.4.0</code></td><td>2026-04-18</td><td>Engineering Team</td><td>Mail system corrections: (1) <code>email_log</code> schema §4.5 corrected — actual columns are <code>user_id</code>, <code>template</code>, <code>recipient</code>, <code>subject</code>, <code>last_error</code> (not <code>recipient_email</code>/<code>payload</code>/<code>error_message</code>); (2) <code>template NOT NULL</code> constraint must be satisfied by every <code>queueAndSend()</code> call — values are <code>WINNER</code>, <code>LOSER</code>, <code>RESTARTED</code>; (3) <code>auctionLost</code> email subject is <code>&quot;You were outbid: ...&quot;</code> not <code>&quot;Auction ended: ...&quot;</code>; (4) ESM Module Namespace Object properties are non-writable — <code>vi.spyOn</code> and <code>vi.mock</code> cannot intercept named imports after module evaluation; use dependency injection: public mail functions accept optional <code>_sendMailFn</code> parameter (defaults to real implementation, tests pass <code>vi.fn()</code> directly)</td></tr>
              <tr><td><code>1.5.0</code></td><td>2026-04-18</td><td>Engineering Team</td><td>Runtime bug fixes: (1) Auth cookie must use <code>sameSite: &apos;none&apos;, secure: true</code> on both login AND logout — browsers only delete a cookie when every attribute matches the original; a sameSite mismatch creates a second cookie and leaves the auth cookie intact; (2) After <code>POST /api/auth/logout</code>, redirect via <code>window.location.href = &apos;/&apos;</code> not <code>router.push()</code> — hard navigation required to bust Next.js 15 client router cache; (3) middleware <code>config.matcher</code> must include all dashboard routes (<code>/auctions</code>, <code>/profile</code>, <code>/bidding</code>) — without them middleware never runs on those pages and unauthenticated users are not redirected; (4) <code>CHANNELS.AUCTION</code> must return <code>private-auction-$&#123;id&#125;</code> — the <code>private-</code> prefix is what tells Pusher JS to call the auth endpoint; without it the client subscribes to a public channel that the server never triggers on; (5) <code>POST /api/pusher/auth</code> must return <code>NextResponse.json(auth)</code> raw — wrapping in <code>jsonSuccess()</code> envelope causes Pusher JS to silently reject the auth response and the subscription never succeeds; (6) Client Pusher init must use <code>channelAuthorization: &#123; endpoint, transport &#125;</code> — the old <code>authEndpoint</code> option is deprecated in Pusher JS v8+; (7) List API responses are <code>&#123; data: [], pagination: &#123;&#125; &#125;</code> flat — read as <code>data.data</code> and <code>data.pagination</code>, NOT <code>data.data.rows</code></td></tr>
              <tr><td><code>1.6.0</code></td><td>2026-04-19</td><td>Engineering Team</td><td>
                Production bug fixes and new features: (1) <strong>Vercel Cron auth</strong> — Vercel Cron sends <code>Authorization: Bearer &lt;CRON_SECRET&gt;</code>, NOT <code>x-cron-secret</code>; <code>withCron</code> now reads the Bearer token first with fallback to the legacy header; (2) <strong>Cron method</strong> — Vercel Cron only supports <code>GET</code>; the route was incorrectly exported as <code>POST</code> and was never invoked; (3) <strong>CHANNELS single source of truth</strong> — <code>CHANNELS</code> and <code>EVENTS</code> were declared in both <code>lib/constants.js</code> and <code>lib/pusher.js</code>; <code>CHANNELS.GLOBAL</code> existed only in <code>pusher.js</code> but the cron imported from <code>constants.js</code>, causing <code>Invalid channel name: undefined</code> on every cron run; fixed by adding <code>GLOBAL</code> to <code>constants.js</code> and making <code>pusher.js</code> re-export from it; (4) <strong>Serverless email fire-and-forget</strong> — all cron email sends were fire-and-forget; Vercel terminates the Lambda the instant the HTTP response is returned, killing all pending Promises; all email sends are now <code>await</code>-ed inside <code>Promise.allSettled()</code> before the response is returned; (5) <strong>Restart email no recipients</strong> — restarted auctions have zero bids by definition so the bidder list was always empty; the creator (<code>auction.created_by</code>) is now always included as a recipient; (6) <strong>Live bid deduplication</strong> — Pusher can deliver the same event twice; <code>setLiveBids</code> now checks for duplicate <code>bidId</code> before prepending; (7) <strong>Live/earlier bid overlap</strong> — after <code>mutateBids()</code>, the SWR refetch returned the just-placed bid which was already shown in the live feed, causing the same bid to appear twice; fixed with <code>liveBidIds</code> Set to filter the SWR list; (8) <strong>Tab-visibility Pusher reconnect</strong> — browsers throttle WebSocket connections in background tabs; a <code>visibilitychange</code> listener now calls <code>pusher.connection.connect()</code> and revalidates SWR when the tab becomes visible again; (9) <strong>Bulk auction management</strong> — new <code>POST /api/admin/auctions/bulk</code> endpoint and checkbox-based row selection on the backoffice auctions page; (10) <strong>Manual cron trigger</strong> — backoffice now calls <code>/api/admin/cron/run</code> (admin-authenticated) instead of the real cron endpoint with a client-side secret; (11) <strong>Email delivery test panel</strong> — moved to <code>/backoffice/tests</code>; uses <code>POST /api/admin/test-email</code> to send real template emails for SMTP verification; (12) <strong>Optimistic auction listing</strong> — new auctions are prepended to the SWR cache immediately on creation so they appear without a page reload
                ; (13) <strong>Pusher useEffect reconnect loop</strong> — <code>mutateAuction</code> and <code>mutateBids</code> from SWR return new function references on every render; including them in the Pusher <code>useEffect</code> dependency array caused the entire Pusher instance to tear down and re-create on every render, dropping all events after the first; fixed by storing mutate functions in <code>useRef</code>s so the Pusher effect only re-runs when the auction <code>id</code> changes
                ; (14) <strong>Live bid list grows forever blocking SWR bids</strong> — <code>liveBids</code> was never cleared after SWR confirmed a bid; <code>liveBidIds</code> accumulated every bid ever placed in the session, causing all subsequent SWR bids to be filtered out of <code>earlierBids</code>; fixed with <code>pendingLiveBids = liveBids.filter(b =&gt; !swrBidIds.has(b.id))</code> so confirmed bids automatically graduate from the live section into the SWR list
                ; (15) <strong>Pusher trigger fire-and-forget in placeBid</strong> — both <code>trigger()</code> calls in <code>bidService.placeBid</code> were unawaited; Vercel kills the Lambda when the HTTP response is returned so the Pusher outbound HTTP call was destroyed mid-flight after the first bid; fixed with <code>await Promise.all([...])</code> so both the per-auction and global triggers complete before <code>placeBid</code> returns
              </td></tr>
              <tr><td><code>1.7.0</code></td><td>2026-04-22</td><td>Engineering Team</td><td>
                New email notifications (FR-32, FR-33): (1) <strong>NEW_AUCTION template</strong> — <code>newAuction()</code> added to <code>lib/mailTemplates.js</code>; displays auction title, seller name, starting price, and close time; sent to all active users (excluding the seller) immediately after auction creation via <code>POST /api/auctions</code>; (2) <strong>NEW_BID template</strong> — <code>newBid()</code> added to <code>lib/mailTemplates.js</code>; displays auction title, bidder name, current bid amount, total bid count, and close time; sent to the auction creator and all previous bidders (excluding the current bidder) immediately after each bid is placed via <code>POST /api/auctions/[id]/bids</code>; (3) <strong>sendNewAuctionEmails()</strong> and <strong>sendNewBidEmails()</strong> wrappers added to <code>lib/services/mailService.js</code> — follow the same <code>queueAndSend</code> + <code>Promise.allSettled</code> pattern as existing wrappers; template enum values <code>NEW_AUCTION</code> and <code>NEW_BID</code> written to <code>email_log.template</code>; (4) <strong>Backoffice test panel</strong> updated — <code>NEW_AUCTION</code> and <code>NEW_BID</code> added to the template dropdown in <code>app/backoffice/tests/page.jsx</code> and to the <code>TEMPLATES</code> allowlist in <code>app/api/admin/test-email/route.js</code>
              </td></tr>
              <tr><td><code>1.8.0</code></td><td>2026-04-22</td><td>Engineering Team</td><td>
                Client-side early close trigger (FR-34): (1) <strong>POST /api/auctions/[id]/close</strong> — new authenticated route that processes a single expired auction immediately when called by a live client; race safety enforced entirely in the DB with <code>SELECT ... FOR UPDATE SKIP LOCKED</code> so only one caller (client or cron) ever holds the row lock and runs the close logic; concurrent callers receive <code>409 ALREADY_PROCESSING</code> and wait for the Pusher broadcast; the cron remains the guaranteed fallback for zero-user scenarios; (2) <strong>handleAuctionExpired callback</strong> — added to the auction detail page as a <code>useCallback</code> that calls the close endpoint, ignores 409 silently, then mutates both SWR caches so the UI syncs immediately regardless of who won the lock race
              </td></tr>
              <tr><td><code>1.9.0</code></td><td>2026-04-22</td><td>Engineering Team</td><td>
                Centralised in-app notification system (FR-41–FR-44): (1) <strong>migration 010</strong> — new <code>notifications</code> table with <code>user_id</code> (FK → users), <code>type</code> (CHECK enum), <code>title</code>, <code>body</code>, <code>auction_id</code> (FK nullable), <code>meta</code> (JSONB), <code>is_read</code>, <code>created_at</code>; three indexes for unread-count, feed listing, and auction lookup; (2) <strong>CHANNELS.USER</strong> — new <code>private-user-{'{userId}'}</code> channel added to <code>lib/constants.js</code>; <strong>NOTIFICATION_TYPE</strong> enum added; <strong>EVENTS.NOTIFICATION_CREATED</strong> event added; (3) <strong>notificationService.js</strong> — single dispatch module; <code>createNotification()</code> inserts a DB row and fires Pusher real-time; <code>fanOut()</code> fans to multiple users via <code>Promise.allSettled</code>; six public helpers: <code>notifyNewAuction</code>, <code>notifyNewBid</code>, <code>notifyAuctionClosed</code> (winner + losers), <code>notifyAuctionRestarted</code>, <code>notifyAuctionActivated</code> — each triggers both in-app and email (activation is in-app only); read helpers: <code>listNotifications</code>, <code>getUnreadCount</code>, <code>markOneRead</code>, <code>markAllRead</code>; (4) <strong>API routes</strong> — <code>GET /api/notifications</code> (paginated, auth-protected) and <code>POST /api/notifications/read</code> (single or all); (5) <strong>All trigger points migrated</strong> — <code>POST /api/auctions</code>, <code>POST /api/auctions/[id]/bids</code>, <code>GET /api/cron/auction-close</code>, <code>POST /api/admin/cron/run</code>, and <code>POST /api/auctions/[id]/close</code> now import from <code>notificationService</code> only — no direct <code>mailService</code> calls remain; (6) <strong>NotificationBell component</strong> — bell icon with unread badge in the nav header; dropdown shows 5 most recent; marks all read on open; subscribes to <code>private-user-{'{userId}'}</code> via Pusher; SWR-backed with real-time prepend via mutate; (7) <strong>/notifications page</strong> — full paginated notification centre with type icons, read/unread state, mark-read per item, and mark-all-read action
              </td></tr>
              <tr><td><code>1.7.1</code></td><td>2026-04-22</td><td>Engineering Team</td><td>
                Winner announcement UI (FR-22, FR-23): (1) <strong>getAuctionById query updated</strong> — added <code>LEFT JOIN users w ON w.id = a.winner_id</code> so <code>winner_name</code> is returned alongside the existing <code>winner_id</code> and <code>winning_amount</code> fields; (2) <strong>Bid panel winner card</strong> — when <code>auction.status === &apos;CLOSED&apos;</code> the bid panel replaces the &quot;not accepting bids&quot; message with a green card showing the winner&apos;s name and final price; if the logged-in user is the winner it reads &quot;You won this auction!&quot; with a confirmation email note; (3) <strong>Pinned winner callout</strong> — a green highlight bar is pinned above the bid history showing the winner name, a checkmark icon, and the winning amount; (4) <strong>Bid history winner row</strong> — the winning bid row receives a green background, green amount text, and a &quot;Winner&quot; badge; if the viewer is the winner their row shows &quot;You&quot; as the name
              </td></tr>
            </tbody>
          </table>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 2. High-Level Architecture                                 */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="architecture">
          <h2>2. High-Level Architecture</h2>
          <p>
            The AS is a <strong>monolithic Next.js application</strong> deployed on Vercel with a
            serverless function model. There is no separate backend server process — all API routes
            live under <code>/app/api/</code> and run as Vercel Edge/Node.js serverless functions.
            External services (Neon, Pusher, SMTP) are accessed over HTTPS/TCP.
          </p>

          <h3>2.1 Component Topology</h3>
          <table>
            <thead><tr><th>Layer</th><th>Technology</th><th>Responsibility</th><th>Traces to</th></tr></thead>
            <tbody>
              <tr><td><strong>Frontend</strong></td><td>Next.js 15 App Router (JSX)</td><td>Client UI, real-time Pusher subscription, JWT storage (httpOnly cookie)</td><td>FR-11, FR-15, FR-22</td></tr>
              <tr><td><strong>API Layer</strong></td><td>Next.js Route Handlers (<code>app/api/**</code>)</td><td>All REST endpoints; input validation; business logic orchestration</td><td>FR-01 – FR-27</td></tr>
              <tr><td><strong>Auth Middleware</strong></td><td>Next.js <code>middleware.js</code></td><td>Auth Guard and Guest Guard; JWT verification on every protected route</td><td>FR-04, FR-25</td></tr>
              <tr><td><strong>Database</strong></td><td>Neon PostgreSQL (serverless)</td><td>Persistent storage; ACID transactions for bids and auction lifecycle</td><td>NFR-01, NFR-04</td></tr>
              <tr><td><strong>Real-Time</strong></td><td>Pusher Channels</td><td>Server-triggered events broadcast to all connected clients</td><td>FR-10, FR-11, FR-15, FR-19, FR-22</td></tr>
              <tr><td><strong>Scheduler</strong></td><td>Vercel Cron Jobs</td><td>Fires every minute; evaluates auctions due for closure or restart</td><td>FR-12, FR-20, FR-21</td></tr>
              <tr><td><strong>Mail</strong></td><td>Nodemailer + SMTP provider</td><td>Transactional emails: welcome, bid update, winner announcement</td><td>FR-07, FR-19, FR-23, FR-24</td></tr>
            </tbody>
          </table>

          <h3>2.2 Request Lifecycle (one HTTP call)</h3>
          <ol>
            <li>Client sends <code>HTTPS</code> request with <code>Authorization: Bearer &lt;jwt&gt;</code> header.</li>
            <li><code>middleware.js</code> intercepts — verifies JWT signature and expiry. If invalid → <code>401</code>. If route is guest-only and user is authenticated → <code>403</code>.</li>
            <li>Request reaches the Route Handler. Zod schema validates the body/query. If invalid → <code>422</code> with field-level errors.</li>
            <li>Route Handler calls one or more <strong>service functions</strong> which execute SQL via <code>@neondatabase/serverless</code>.</li>
            <li>If the operation involves a state change, the service triggers a <strong>Pusher publish</strong> and/or queues a <strong>mail send</strong>.</li>
            <li>Route Handler returns a standardised <strong>response envelope</strong> (see §12).</li>
          </ol>
        </section>

        {/* ═══════════════════════���══════════════════════════════════ */}
        {/* 3. Folder & Module Structure                               */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="folder">
          <h2>3. Folder &amp; Module Structure</h2>
          <p>
            The project follows a <strong>feature-sliced</strong> layout inside the Next.js App Router.
            All server logic lives in <code>lib/</code>; client components in <code>components/</code>;
            and API routes in <code>app/api/</code>.
          </p>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-4 text-xs font-mono text-[var(--brand)] overflow-x-auto leading-relaxed">
{`/
├── app/
│   ├── layout.jsx                   # Root layout — fonts, global providers
│   ├── page.jsx                     # Public landing page
│   ├── globals.css                  # Design tokens & global styles
│   │
│   ├── (auth)/                      # Guest-guard group
│   │   ├── login/page.jsx
│   │   └── register/page.jsx
│   │
│   ├── (dashboard)/                 # Auth-guard group
│   │   ├── layout.jsx               # Dashboard shell with sidebar
│   │   ├── auctions/page.jsx        # Live auctions list
│   │   ├── auctions/[id]/page.jsx   # Single auction detail + bid form
│   │   └── profile/page.jsx         # User profile & deregister
│   │
│   	├── backoffice/                  # Admin-only auth-guard group
│   │   ├── layout.jsx
│   │   ├── page.jsx                 # Admin overview
│   │   ├── users/page.jsx
│   │   ├── auctions/page.jsx
│   │   ├── tests/page.jsx           # Test runner panel (FR-27, FR-34–FR-36)
│   │   └── settings/page.jsx        # Settings panel (FR-28–FR-33, FR-37)
│   │
│   ├── docs/                        # Documentation portal (this app)
│   │   ├── layout.jsx
│   │   ├── page.jsx
│   │   ├── requirements/page.jsx    # Phase 01
│   │   └── design/page.jsx          # Phase 02 (this file)
│   │
│   └── api/                         # REST API — Route Handlers
│       ├── auth/
│       │   ���── register/route.js
│       │   ├── login/route.js
│       │   └── logout/route.js
│       ├── users/
│       │   ├── route.js             # GET /api/users (admin)
│       │   └── [id]/route.js        # GET · DELETE /api/users/:id
│       ├── auctions/
│       │   ├── route.js             # GET · POST /api/auctions
│       │   └── [id]/
│       │       ├── route.js         # GET /api/auctions/:id
│       │       └── bids/route.js    # GET · POST /api/auctions/:id/bids
│       ├── cron/
│       │   └── process-auctions/route.js  # Internal cron endpoint
│       └── admin/
│           ├── users/route.js
│           ├── auctions/route.js
│           ├── env/route.js              # GET  — env var status board
│           ├── db/
│           │   ├── status/route.js       # GET  — migration + table status
│           │   ├── migrate/route.js      # POST — run pending migrations
│           │   └── reset/route.js        # POST — reset DB (destructive)
│           ├── scripts/
│           │   ├── route.js              # GET  — list available scripts
│           │   └── run/route.js          # POST — execute a script
│           └── tests/
│               └── run/route.js          # POST — trigger Vitest suite
│
├── lib/
│   ├── db.js                        # Neon connection pool singleton
│   ├── auth.js                      # JWT sign / verify helpers
│   ├── hash.js                      # bcrypt helpers
│   ├── pusher.js                    # Pusher server client
│   ├── mail.js                      # Nodemailer transporter
│   ├── response.js                  # Standard response envelope helpers
│   ├── errors.js                    # Application error classes
│   │
│   └── services/                    # Pure business-logic functions (no HTTP)
│       ├── user.service.js
│       ├── auction.service.js
│       ├── bid.service.js
│       ├── cron.service.js
│       └── mail.service.js
│
├── middleware.js                     # Auth Guard + Guest Guard
│
├── components/
│   ├── ui/                          # shadcn/ui primitives
│   ├── docs/                        # Docs portal components
│   ├── auctions/                    # Auction UI components
│   │   ├── AuctionCard.jsx
│   │   ├── BidForm.jsx
│   │   └── CountdownTimer.jsx
│   └── layout/
│       ├── DashboardSidebar.jsx
│       └── DashboardHeader.jsx
│
├── hooks/
│   ├── usePusher.js                 # Pusher subscription hook
│   ├── useAuction.js                # SWR hook for auction data
│   └── useAuth.js                   # Auth context consumer
│
├── context/
│   └── AuthContext.jsx              # JWT context provider (client-side)
│
├── scripts/                         # DB migration SQL files
│   ├── 001_create_users.sql
│   ├── 002_create_auctions.sql
│   ├── 003_create_bids.sql
│   ├── 004_create_email_log.sql
│   └── 005_create_indexes.sql
│
└���─ __tests__/
    ├── unit/
    │   ├── auction.service.test.js
    │   ├── bid.service.test.js
    │   └── auth.test.js
    └── feature/
        ├── register.test.js
        ├── bid.test.js
        └── auction-lifecycle.test.js`}
          </pre>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 4. Database Design                                         */}
        {/* ════════════════════════════════════════��═════════════════ */}
        <section id="database">
          <h2>4. Database Design — ERD &amp; Table Schemas</h2>
          <p>
            The database is <strong>Neon PostgreSQL</strong>. All timestamps are stored as
            <code>TIMESTAMPTZ</code> (UTC). UUIDs are used as primary keys throughout to prevent
            enumeration attacks. All monetary values are stored as <code>NUMERIC(12,2)</code>.
          </p>

          <h3>4.1 Entity Relationship Overview</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-4 text-xs font-mono text-[var(--brand)] overflow-x-auto leading-relaxed">
{`┌──────────────────┐         ┌──────────────────────┐         ┌────────────────────┐
│      users       │         │       auctions        │         │       bids         │
│──────────────────│         │──────────────────────│         │────────────────────│
│ id (PK, UUID)    │◄────────│ seller_id (FK→users) │         │ id (PK, UUID)      │
│ name (UNIQUE)    │         │ id (PK, UUID)         │◄────────│ auction_id (FK)    │
│ password_hash    │         │ item_name             │         │ bidder_id (FK→users│
│ email            │         │ description           │         │ amount NUMERIC     │
│ role             ��         │ status                │         │ placed_at TIMESTAMPTZ│
│ created_at       │         │ open_at               │         └────────────────────┘
│ updated_at       │         │ close_at              │
└──────────────────┘         │ winner_id (FK→users)  │         ┌──────���─────────────┐
                             │ cycle_count           │         │    email_log       │
                             │ created_at            │         │────────────────────│
                             │ updated_at            │         │ id (PK, UUID)      │
                             └──────────────────────┘         │ recipient_email    │
                                                              │ template           │
                                                              │ status             │
                                                              │ sent_at            │
                                                              │ error_message      │
                                                              └────────────────────┘`}
          </pre>

          <h3>4.2 Table: <code>users</code></h3>
          <table>
            <thead><tr><th>Column</th><th>Type</th><th>Constraints</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>id</code></td><td><code>UUID</code></td><td><code>PRIMARY KEY DEFAULT gen_random_uuid()</code></td><td>Never exposed in URLs directly for security</td></tr>
              <tr><td><code>name</code></td><td><code>VARCHAR(64)</code></td><td><code>NOT NULL UNIQUE</code></td><td>Case-insensitive uniqueness enforced via <code>LOWER(name)</code> unique index</td></tr>
              <tr><td><code>email</code></td><td><code>VARCHAR(254)</code></td><td><code>NOT NULL UNIQUE</code></td><td>Used for SMTP notifications only</td></tr>
              <tr><td><code>password_hash</code></td><td><code>TEXT</code></td><td><code>NOT NULL</code></td><td>bcrypt hash, cost factor 12. Never returned by any API</td></tr>
              <tr><td><code>role</code></td><td><code>VARCHAR(16)</code></td><td><code>NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin'))</code></td><td>Controls backoffice access</td></tr>
              <tr><td><code>created_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td></td></tr>
              <tr><td><code>updated_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td>Updated via trigger on row change</td></tr>
            </tbody>
          </table>

          <h3>4.3 Table: <code>auctions</code></h3>
          <table>
            <thead><tr><th>Column</th><th>Type</th><th>Constraints</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>id</code></td><td><code>UUID</code></td><td><code>PRIMARY KEY DEFAULT gen_random_uuid()</code></td><td></td></tr>
              <tr><td><code>seller_id</code></td><td><code>UUID</code></td><td><code>NOT NULL REFERENCES users(id) ON DELETE RESTRICT</code></td><td>Seller cannot deregister while auction is ACTIVE (FR-06)</td></tr>
              <tr><td><code>item_name</code></td><td><code>VARCHAR(255)</code></td><td><code>NOT NULL</code></td><td>Displayed to all registered users</td></tr>
              <tr><td><code>description</code></td><td><code>TEXT</code></td><td><code>NOT NULL</code></td><td>Full item description</td></tr>
              <tr><td><code>status</code></td><td><code>VARCHAR(16)</code></td><td><code>NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CLOSED','RESTARTING'))</code></td><td>State machine: ACTIVE → CLOSED or ACTIVE → RESTARTING → ACTIVE</td></tr>
              <tr><td><code>open_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td>Timestamp of most recent cycle open</td></tr>
              <tr><td><code>close_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL</code></td><td>Computed as <code>open_at + INTERVAL '5 minutes'</code></td></tr>
              <tr><td><code>winner_id</code></td><td><code>UUID</code></td><td><code>REFERENCES users(id) ON DELETE SET NULL</code></td><td>NULL while ACTIVE. Set on CLOSED with a winner</td></tr>
              <tr><td><code>cycle_count</code></td><td><code>INTEGER</code></td><td><code>NOT NULL DEFAULT 1</code></td><td>Incremented on each restart. Useful for analytics. No upper bound (FR-20)</td></tr>
              <tr><td><code>created_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td>Original creation time — never changes across restarts</td></tr>
              <tr><td><code>updated_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td></td></tr>
            </tbody>
          </table>

          <h3>4.4 Table: <code>bids</code></h3>
          <table>
            <thead><tr><th>Column</th><th>Type</th><th>Constraints</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>id</code></td><td><code>UUID</code></td><td><code>PRIMARY KEY DEFAULT gen_random_uuid()</code></td><td></td></tr>
              <tr><td><code>auction_id</code></td><td><code>UUID</code></td><td><code>NOT NULL REFERENCES auctions(id) ON DELETE CASCADE</code></td><td></td></tr>
              <tr><td><code>bidder_id</code></td><td><code>UUID</code></td><td><code>NOT NULL REFERENCES users(id) ON DELETE RESTRICT</code></td><td>Bidder cannot deregister while leading (FR-06)</td></tr>
              <tr><td><code>amount</code></td><td><code>NUMERIC(12,2)</code></td><td><code>NOT NULL CHECK (amount &gt; 0)</code></td><td>All bids stored regardless of whether they are the highest (FR-16)</td></tr>
              <tr><td><code>cycle</code></td><td><code>INTEGER</code></td><td><code>NOT NULL DEFAULT 1</code></td><td>Matches <code>auctions.cycle_count</code> at time of placement. Allows per-cycle analytics</td></tr>
              <tr><td><code>placed_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td>Server-side timestamp. Used for tie-breaking (FR-18). Never client-provided</td></tr>
            </tbody>
          </table>

          <h3>4.5 Table: <code>email_log</code></h3>
          <p className="text-xs text-[var(--muted-foreground)] mb-2">
            Every send attempt is written here before the SMTP call is made, providing a complete audit trail regardless of delivery outcome.
          </p>
          <table>
            <thead><tr><th>Column</th><th>Type</th><th>Constraints</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>id</code></td><td><code>UUID</code></td><td><code>PRIMARY KEY DEFAULT gen_random_uuid()</code></td><td></td></tr>
              <tr><td><code>user_id</code></td><td><code>UUID</code></td><td><code>REFERENCES users(id) ON DELETE SET NULL</code></td><td>Nullable — system emails may have no associated user</td></tr>
              <tr><td><code>template</code></td><td><code>VARCHAR(50)</code></td><td><code>NOT NULL</code></td><td>One of: <code>NEW_AUCTION</code>, <code>NEW_BID</code>, <code>WINNER</code>, <code>LOSER</code>, <code>RESTARTED</code></td></tr>
              <tr><td><code>recipient</code></td><td><code>VARCHAR(255)</code></td><td><code>NOT NULL</code></td><td>Destination email address</td></tr>
              <tr><td><code>subject</code></td><td><code>VARCHAR(255)</code></td><td><code>NOT NULL</code></td><td>Email subject line as sent</td></tr>
              <tr><td><code>status</code></td><td><code>VARCHAR(10)</code></td><td><code>NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENT','FAILED','RETRYING'))</code></td><td>FR-24: failures logged, not thrown</td></tr>
              <tr><td><code>attempts</code></td><td><code>INTEGER</code></td><td><code>NOT NULL DEFAULT 0</code></td><td>Incremented on each send attempt</td></tr>
              <tr><td><code>sent_at</code></td><td><code>TIMESTAMPTZ</code></td><td></td><td>NULL until successfully sent</td></tr>
              <tr><td><code>last_error</code></td><td><code>TEXT</code></td><td></td><td>Most recent SMTP error message, if any</td></tr>
              <tr><td><code>created_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td></td></tr>
            </tbody>
          </table>

          <h3>4.6 Table: <code>admin_audit_log</code></h3>
          <p>
            Records every sensitive admin operation (migrations, DB reset, script execution, test runs)
            to satisfy FR-37. Read-only from the Settings panel; written only by server-side admin
            service functions.
          </p>
          <table>
            <thead><tr><th>Column</th><th>Type</th><th>Constraints</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>id</code></td><td><code>UUID</code></td><td><code>PRIMARY KEY DEFAULT gen_random_uuid()</code></td><td></td></tr>
              <tr><td><code>admin_id</code></td><td><code>UUID</code></td><td><code>NOT NULL REFERENCES users(id) ON DELETE SET NULL</code></td><td>The admin who performed the action</td></tr>
              <tr><td><code>action</code></td><td><code>VARCHAR(64)</code></td><td><code>NOT NULL CHECK (action IN ('MIGRATE','DB_RESET','RUN_SCRIPT','RUN_TESTS','ENV_CHECK'))</code></td><td>Machine-readable action type</td></tr>
              <tr><td><code>detail</code></td><td><code>TEXT</code></td><td></td><td>Human-readable description, e.g. script file name or test suite name</td></tr>
              <tr><td><code>outcome</code></td><td><code>VARCHAR(16)</code></td><td><code>NOT NULL CHECK (outcome IN ('SUCCESS','FAILURE','PARTIAL'))</code></td><td></td></tr>
              <tr><td><code>error_message</code></td><td><code>TEXT</code></td><td></td><td>Populated on FAILURE; NULL on SUCCESS</td></tr>
              <tr><td><code>created_at</code></td><td><code>TIMESTAMPTZ</code></td><td><code>NOT NULL DEFAULT NOW()</code></td><td>Immutable — audit rows are never updated</td></tr>
            </tbody>
          </table>

          <h3>4.7 Indexes</h3>
          <table>
            <thead><tr><th>Table</th><th>Index</th><th>Type</th><th>Rationale</th></tr></thead>
            <tbody>
              <tr><td><code>users</code></td><td><code>LOWER(name)</code></td><td>UNIQUE B-tree</td><td>Case-insensitive uniqueness + fast login lookup</td></tr>
              <tr><td><code>auctions</code></td><td><code>status, close_at</code></td><td>Composite B-tree</td><td>Cron query: <code>WHERE status='ACTIVE' AND close_at &lt;= NOW()</code></td></tr>
              <tr><td><code>auctions</code></td><td><code>seller_id</code></td><td>B-tree</td><td>Deregistration guard lookup</td></tr>
              <tr><td><code>bids</code></td><td><code>auction_id, amount DESC, placed_at ASC</code></td><td>Composite B-tree</td><td>Winner determination query</td></tr>
              <tr><td><code>bids</code></td><td><code>bidder_id</code></td><td>B-tree</td><td>Deregistration guard: is user current highest bidder?</td></tr>
              <tr><td><code>email_log</code></td><td><code>status</code></td><td>B-tree</td><td>Retry queue scan: <code>WHERE status IN ('PENDING','RETRYING')</code></td></tr>
              <tr><td><code>admin_audit_log</code></td><td><code>admin_id, created_at DESC</code></td><td>Composite B-tree</td><td>Settings panel audit log feed: filter by admin, ordered by time</td></tr>
              <tr><td><code>admin_audit_log</code></td><td><code>action, created_at DESC</code></td><td>Composite B-tree</td><td>Filter audit log by action type</td></tr>
            </tbody>
          </table>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 5. Migration Strategy                                      */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="migrations">
          <h2>5. Migration Strategy</h2>
          <p>
            Migrations are <strong>sequential numbered SQL files</strong> stored in <code>/scripts/</code>.
            They are run in order via the v0 script executor (or a custom Node.js runner in CI).
            There is no ORM migration tool — raw SQL only, for full control, ACID compliance, and
            transparency.
          </p>

          <h3>5.1 Rules</h3>
          <ul>
            <li><strong>Never edit a deployed migration.</strong> Always add a new numbered file.</li>
            <li>Each file must be idempotent where possible (<code>CREATE TABLE IF NOT EXISTS</code>, <code>CREATE INDEX IF NOT EXISTS</code>).</li>
            <li>Destructive changes (column drops, renames) must be preceded by a data-backfill migration.</li>
            <li>Migration files are named: <code>NNN_verb_subject.sql</code> (e.g. <code>003_create_bids.sql</code>).</li>
            <li><strong>Multi-statement files are supported.</strong> The migration runner splits each file on <code>;</code> using a dollar-quote-aware parser, so PL/pgSQL trigger functions (<code>$$...$$</code>) are executed as single atomic statements. Do not rely on <code>BEGIN/COMMIT</code> wrapping inside migration files — the runner executes each statement individually via the Neon HTTP API which does not support multi-statement requests.</li>
            <li><strong>First-run bootstrap:</strong> <code>schema_migrations</code> is created by <code>001_create_schema_migrations.sql</code>. The runner handles the case where this table does not yet exist by catching the error and treating all files as pending.</li>
          </ul>

          <h3>5.2 Migration File Index</h3>
          <table>
            <thead><tr><th>File</th><th>Description</th><th>Tables Affected</th></tr></thead>
            <tbody>
              <tr><td><code>001_create_users.sql</code></td><td>Create <code>users</code> table + <code>updated_at</code> trigger</td><td>users</td></tr>
              <tr><td><code>002_create_auctions.sql</code></td><td>Create <code>auctions</code> table</td><td>auctions</td></tr>
              <tr><td><code>003_create_bids.sql</code></td><td>Create <code>bids</code> table</td><td>bids</td></tr>
              <tr><td><code>004_create_email_log.sql</code></td><td>Create <code>email_log</code> table</td><td>email_log</td></tr>
              <tr><td><code>005_create_indexes.sql</code></td><td>All performance indexes across all tables</td><td>All</td></tr>
              <tr><td><code>006_create_admin_audit_log.sql</code></td><td>Create <code>admin_audit_log</code> table + composite indexes (FR-37)</td><td>admin_audit_log</td></tr>
            </tbody>
          </table>

          <h3>5.3 <code>updated_at</code> Trigger Pattern</h3>
          <p>All tables with an <code>updated_at</code> column use a shared PL/pgSQL trigger function:</p>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Applied to each table:
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();`}
          </pre>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 6. REST API Contract                                       */}
        {/* ═════════════════���════════════════════════════════════════ */}
        <section id="api">
          <h2>6. REST API Contract</h2>
          <p>
            All API routes live under <code>/api/</code>. All requests and responses use
            <code>Content-Type: application/json</code>. Authenticated endpoints require
            <code>Authorization: Bearer &lt;jwt&gt;</code>. Responses follow the standard envelope
            defined in §12.
          </p>

          <h3>6.1 Auth Endpoints</h3>

          <Endpoint
            method="POST"
            path="/api/auth/register"
            auth={false}
            summary="Register a new user account. Sends a welcome email on success. Returns a JWT token so the user is immediately authenticated."
            request={[
              { field: 'name',     type: 'string', required: true,  notes: 'Min 2, max 64 chars. Alphanumeric + underscores only. Case-insensitive unique.' },
              { field: 'email',    type: 'string', required: true,  notes: 'Valid email format. Must be unique.' },
              { field: 'password', type: 'string', required: true,  notes: 'Min 8 chars, at least 1 uppercase, 1 number.' },
            ]}
            response={`{
  "success": true,
  "data": {
    "user": { "id": "uuid", "name": "string", "email": "string", "role": "user", "created_at": "ISO8601" },
    "token": "eyJ..."
  },
  "message": "Registration successful"
}`}
            errors={['400 Validation Error', '409 Name already taken', '409 Email already taken', '500 Internal Server Error']}
            notes="JWT is also set as an httpOnly Secure cookie (same response) for browser clients. FR-01, FR-02, FR-07."
          />

          <Endpoint
            method="POST"
            path="/api/auth/login"
            auth={false}
            summary="Authenticate with name and password. Returns a signed JWT token."
            request={[
              { field: 'name',     type: 'string', required: true, notes: 'Case-insensitive match.' },
              { field: 'password', type: 'string', required: true, notes: '' },
            ]}
            response={`{
  "success": true,
  "data": {
    "user": { "id": "uuid", "name": "string", "email": "string", "role": "user|admin" },
    "token": "eyJ..."
  },
  "message": "Login successful"
}`}
            errors={['400 Validation Error', '401 Invalid credentials', '500 Internal Server Error']}
            notes="FR-03. Token expiry: 24h. Payload: { sub: userId, name, role, iat, exp }."
          />

          <Endpoint
            method="POST"
            path="/api/auth/logout"
            auth={true}
            summary="Clears the httpOnly JWT cookie. For Bearer-token-only clients, the client simply discards the token."
            request={[]}
            response={`{ "success": true, "data": null, "message": "Logged out" }`}
            errors={['401 Not authenticated']}
          />

          <h3>6.2 User Endpoints</h3>

          <Endpoint
            method="GET"
            path="/api/users/me"
            auth={true}
            summary="Returns the authenticated user's profile."
            response={`{
  "success": true,
  "data": {
    "id": "uuid", "name": "string", "email": "string",
    "role": "user", "created_at": "ISO8601"
  }
}`}
            errors={['401 Unauthorized']}
          />

          <Endpoint
            method="DELETE"
            path="/api/users/me"
            auth={true}
            summary="Deregister (delete) the authenticated user's account. Enforces business rules FR-06: denied if user is active seller or current highest bidder on any open auction."
            response={`{ "success": true, "data": null, "message": "Account deleted" }`}
            errors={['401 Unauthorized', '409 Cannot deregister: active seller', '409 Cannot deregister: active highest bidder', '500 Internal Server Error']}
            notes="FR-05, FR-06. Uses a database transaction to check both constraints atomically before deleting."
          />

          <Endpoint
            method="GET"
            path="/api/users"
            auth={true}
            summary="[Admin only] List all registered users with pagination."
            request={[
              { field: 'page',  type: 'integer (query)', required: false, notes: 'Default 1' },
              { field: 'limit', type: 'integer (query)', required: false, notes: 'Default 20, max 100' },
            ]}
            response={`{
  "success": true,
  "data": {
    "users": [{ "id": "uuid", "name": "string", "email": "string", "role": "string", "created_at": "ISO8601" }],
    "pagination": { "page": 1, "limit": 20, "total": 42, "pages": 3 }
  }
}`}
            errors={['401 Unauthorized', '403 Admin only']}
          />

          <h3>6.3 Auction Endpoints</h3>

          <Endpoint
            method="GET"
            path="/api/auctions"
            auth={true}
            summary="List all auctions. Supports filtering by status. Returns the current highest bid for each."
            request={[
              { field: 'status', type: 'string (query)', required: false, notes: "One of: ACTIVE | CLOSED | RESTARTING. Omit for all." },
              { field: 'page',   type: 'integer (query)', required: false, notes: 'Default 1' },
              { field: 'limit',  type: 'integer (query)', required: false, notes: 'Default 20' },
            ]}
            response={`{
  "success": true,
  "data": {
    "auctions": [{
      "id": "uuid",
      "item_name": "string",
      "description": "string",
      "status": "ACTIVE",
      "open_at": "ISO8601",
      "close_at": "ISO8601",
      "cycle_count": 1,
      "seller": { "id": "uuid", "name": "string" },
      "highest_bid": { "amount": "99.99", "bidder": { "id": "uuid", "name": "string" } } | null
    }],
    "pagination": { "page": 1, "limit": 20, "total": 5, "pages": 1 }
  }
}`}
            errors={['401 Unauthorized', '422 Invalid status filter']}
            notes="FR-11. highest_bid is computed via a sub-query on the bids table — same logic as winner determination."
          />

          <Endpoint
            method="POST"
            path="/api/auctions"
            auth={true}
            summary="Create a new auction item. Opens a 5-minute auction window immediately. Broadcasts auction:new to all registered users via Pusher."
            request={[
              { field: 'item_name',    type: 'string', required: true,  notes: 'Min 2, max 255 chars.' },
              { field: 'description',  type: 'string', required: true,  notes: 'Min 10, max 5000 chars.' },
            ]}
            response={`{
  "success": true,
  "data": {
    "auction": {
      "id": "uuid", "item_name": "string", "description": "string",
      "status": "ACTIVE", "open_at": "ISO8601", "close_at": "ISO8601",
      "cycle_count": 1,
      "seller": { "id": "uuid", "name": "string" }
    }
  },
  "message": "Auction created"
}`}
            errors={['401 Unauthorized', '400 Validation Error']}
            notes="FR-08, FR-09, FR-10. close_at = open_at + 5 minutes, set server-side."
          />

          <Endpoint
            method="GET"
            path="/api/auctions/:id"
            auth={true}
            summary="Get full details of a single auction including all bids and current highest bid."
            response={`{
  "success": true,
  "data": {
    "auction": {
      "id": "uuid", "item_name": "string", "description": "string",
      "status": "ACTIVE | CLOSED | RESTARTING",
      "open_at": "ISO8601", "close_at": "ISO8601",
      "cycle_count": 1,
      "seller": { "id": "uuid", "name": "string" },
      "winner": { "id": "uuid", "name": "string" } | null,
      "highest_bid": { "amount": "99.99", "bidder": { "id": "uuid", "name": "string" } } | null,
      "bid_count": 12
    }
  }
}`}
            errors={['401 Unauthorized', '404 Auction not found']}
          />

          <h3>6.4 Bid Endpoints</h3>

          <Endpoint
            method="POST"
            path="/api/auctions/:id/bids"
            auth={true}
            summary="Place a bid on an active auction. All bids are stored (FR-16). If this bid is the new highest, a Pusher broadcast is triggered immediately."
            request={[
              { field: 'amount', type: 'string | number', required: true, notes: 'Must be a positive number. Stored as NUMERIC(12,2). No enforced minimum above current bid — all bids accepted and stored.' },
            ]}
            response={`{
  "success": true,
  "data": {
    "bid": {
      "id": "uuid",
      "auction_id": "uuid",
      "amount": "99.99",
      "placed_at": "ISO8601",
      "is_highest": true
    }
  },
  "message": "Bid placed"
}`}
            errors={['401 Unauthorized', '404 Auction not found', '422 Auction is not ACTIVE', '400 Invalid amount']}
            notes="FR-13, FR-14, FR-15, FR-16. placed_at is set server-side — never accepted from the client body."
          />

          <Endpoint
            method="GET"
            path="/api/auctions/:id/bids"
            auth={true}
            summary="List all bids for an auction, ordered by amount DESC then placed_at ASC."
            request={[
              { field: 'page',  type: 'integer (query)', required: false, notes: 'Default 1' },
              { field: 'limit', type: 'integer (query)', required: false, notes: 'Default 50' },
            ]}
            response={`{
  "success": true,
  "data": {
    "bids": [{
      "id": "uuid",
      "amount": "99.99",
      "placed_at": "ISO8601",
      "cycle": 1,
      "bidder": { "id": "uuid", "name": "string" }
    }],
    "pagination": { "page": 1, "limit": 50, "total": 12, "pages": 1 }
  }
}`}
            errors={['401 Unauthorized', '404 Auction not found']}
          />

          <h3>6.5 Admin Settings Endpoints</h3>

          <Endpoint
            method="GET"
            path="/api/admin/env"
            auth={true}
            summary="[Admin only] Returns the status (set / unset) of every required environment variable, grouped by category. Secret values are NEVER returned — only boolean presence. Traces to FR-29, NFR-13."
            response={`{
  "success": true,
  "data": {
    "groups": [
      {
        "category": "Auth",
        "vars": [
          { "key": "JWT_SECRET",  "set": true  },
          { "key": "JWT_EXPIRY",  "set": true  }
        ]
      },
      {
        "category": "Database",
        "vars": [
          { "key": "DATABASE_URL",      "set": true  },
          { "key": "TEST_DATABASE_URL", "set": false }
        ]
      },
      {
        "category": "Pusher",
        "vars": [
          { "key": "PUSHER_APP_ID",              "set": true },
          { "key": "PUSHER_KEY",                 "set": true },
          { "key": "PUSHER_SECRET",              "set": true },
          { "key": "PUSHER_CLUSTER",             "set": true },
          { "key": "NEXT_PUBLIC_PUSHER_KEY",     "set": true },
          { "key": "NEXT_PUBLIC_PUSHER_CLUSTER", "set": true }
        ]
      },
      {
        "category": "SMTP",
        "vars": [
          { "key": "SMTP_HOST",  "set": true  },
          { "key": "SMTP_PORT",  "set": true  },
          { "key": "SMTP_USER",  "set": true  },
          { "key": "SMTP_PASS",  "set": true  },
          { "key": "SMTP_FROM",  "set": true  }
        ]
      },
      {
        "category": "Cron",
        "vars": [
          { "key": "CRON_SECRET", "set": true }
        ]
      }
    ],
    "total": 15,
    "missing": 1
  }
}`}
            errors={['401 Unauthorized', '403 Admin only']}
            notes="Values are checked via process.env[key] !== undefined && process.env[key] !== ''. The response is safe to log and display in the UI."
          />

          <Endpoint
            method="GET"
            path="/api/admin/db/status"
            auth={true}
            summary="[Admin only] Returns the current database migration status and live table row counts. Traces to FR-30."
            response={`{
  "success": true,
  "data": {
    "migrations": [
      { "file": "001_create_users.sql",           "applied": true,  "applied_at": "ISO8601" },
      { "file": "002_create_auctions.sql",         "applied": true,  "applied_at": "ISO8601" },
      { "file": "003_create_bids.sql",             "applied": true,  "applied_at": "ISO8601" },
      { "file": "004_create_email_log.sql",        "applied": true,  "applied_at": "ISO8601" },
      { "file": "005_create_indexes.sql",          "applied": true,  "applied_at": "ISO8601" },
      { "file": "006_create_admin_audit_log.sql",  "applied": false, "applied_at": null       }
    ],
    "tables": [
      { "name": "users",           "rows": 42,  "exists": true },
      { "name": "auctions",        "rows": 18,  "exists": true },
      { "name": "bids",            "rows": 203, "exists": true },
      { "name": "email_log",       "rows": 57,  "exists": true },
      { "name": "admin_audit_log", "rows": 0,   "exists": false }
    ]
  }
}`}
            errors={['401 Unauthorized', '403 Admin only', '500 Database connection error']}
            notes="Migration applied status is determined by querying a schema_migrations tracking table created by the first migration. Table existence and row counts are queried via information_schema."
          />

          <Endpoint
            method="POST"
            path="/api/admin/db/migrate"
            auth={true}
            summary="[Admin only] Runs all pending migration files in numerical order, each within its own BEGIN/COMMIT transaction. Returns a per-file result. Writes an audit log entry. Traces to FR-31, FR-37."
            request={[]}
            response={`{
  "success": true,
  "data": {
    "ran": 1,
    "results": [
      {
        "file": "006_create_admin_audit_log.sql",
        "status": "applied",
        "duration_ms": 42
      }
    ]
  },
  "message": "1 migration applied"
}`}
            errors={['401 Unauthorized', '403 Admin only', '500 Migration failed — rolled back']}
            notes="If any migration fails, that migration is rolled back and execution stops. Already-applied migrations are never re-run (idempotency via schema_migrations table). FR-31."
          />

          <Endpoint
            method="POST"
            path="/api/admin/db/reset"
            auth={true}
            summary="[Admin only] DESTRUCTIVE. Drops all application tables and re-runs all migrations from scratch. Requires a passphrase confirmation field to prevent accidental execution. Writes an audit log entry. Traces to FR-32, NFR-14."
            request={[
              { field: 'passphrase', type: 'string', required: true, notes: 'Must match ADMIN_RESET_PASSPHRASE env var. Prevents accidental data loss.' },
            ]}
            response={`{
  "success": true,
  "data": { "dropped_tables": 5, "migrations_applied": 6 },
  "message": "Database reset and re-migrated successfully"
}`}
            errors={['401 Unauthorized', '403 Admin only', '403 Invalid passphrase', '500 Reset failed — manual intervention required']}
            notes="This is the only endpoint where a 500 does NOT guarantee a rollback — a partial drop could leave the DB in an inconsistent state. The error message will indicate which step failed. FR-32, NFR-14."
          />

          <Endpoint
            method="GET"
            path="/api/admin/scripts"
            auth={true}
            summary="[Admin only] Lists all available script files in the /scripts directory that can be executed from the Settings panel. Traces to FR-33."
            response={`{
  "success": true,
  "data": {
    "scripts": [
      { "file": "001_create_users.sql",          "type": "sql", "description": "Create users table" },
      { "file": "002_create_auctions.sql",        "type": "sql", "description": "Create auctions table" },
      { "file": "seed_test_data.js",              "type": "js",  "description": "Seed database with test fixtures" }
    ]
  }
}`}
            errors={['401 Unauthorized', '403 Admin only']}
          />

          <Endpoint
            method="POST"
            path="/api/admin/scripts/run"
            auth={true}
            summary="[Admin only] Executes a selected script file from /scripts. SQL files are run against the database; JS files are executed in a Node.js child process. stdout/stderr are captured and returned. Writes an audit log entry. Traces to FR-33, FR-37."
            request={[
              { field: 'file', type: 'string', required: true, notes: 'Filename from /scripts directory. Must be in the allow-list — path traversal is rejected.' },
            ]}
            response={`{
  "success": true,
  "data": {
    "file": "seed_test_data.js",
    "exit_code": 0,
    "stdout": "Inserted 10 test users\\nInserted 5 test auctions\\nDone.",
    "stderr": "",
    "duration_ms": 312
  }
}`}
            errors={['401 Unauthorized', '403 Admin only', '400 File not in allow-list', '500 Script execution failed']}
            notes="Security: only files within /scripts are permitted — the file parameter is validated against the directory listing before execution. Relative paths (../) are rejected outright. FR-33."
          />

          <h3>6.6 Test Runner Endpoint</h3>

          <Endpoint
            method="POST"
            path="/api/admin/tests/run"
            auth={true}
            summary="[Admin only] Spawns a Vitest child process for the selected test suite and mode. Returns results synchronously (for short suites) or via streaming. Writes an audit log entry. Traces to FR-34, FR-35, FR-36, FR-37."
            request={[
              { field: 'suite', type: 'string', required: true,  notes: "One of: 'unit' | 'feature' | 'all'" },
              { field: 'mode',  type: 'string', required: true,  notes: "'sandbox' uses TEST_DATABASE_URL. 'live' uses DATABASE_URL (read-only tests only)." },
            ]}
            response={`{
  "success": true,
  "data": {
    "suite": "unit",
    "mode": "sandbox",
    "duration_ms": 1842,
    "summary": { "passed": 24, "failed": 0, "skipped": 1, "total": 25 },
    "results": [
      {
        "file": "__tests__/unit/auth.test.js",
        "tests": [
          { "name": "signs a JWT with correct claims", "status": "passed", "duration_ms": 4 },
          { "name": "rejects expired token",           "status": "passed", "duration_ms": 3 }
        ]
      }
    ]
  }
}`}
            errors={['401 Unauthorized', '403 Admin only', '400 Invalid suite or mode', '503 Test runner already in progress', '500 Vitest process failed to start']}
            notes="In sandbox mode, DATABASE_URL is replaced with TEST_DATABASE_URL for the duration of the child process. Live mode is blocked from running any tests that perform write operations — a compile-time annotation @read-only on test files enforces this. FR-34, NFR-15."
          />

          <h3>6.7 Cron Endpoint (Internal)</h3>

          <Endpoint
            method="POST"
            path="/api/cron/process-auctions"
            auth={false}
            summary="Internal endpoint called by Vercel Cron every minute. Evaluates all ACTIVE auctions whose close_at has passed. Closes auctions with bids (determines winner) or restarts them indefinitely (FR-20). Protected by a shared secret header, not JWT."
            request={[]}
            response={`{
  "success": true,
  "data": {
    "processed": 3,
    "closed_with_winner": 2,
    "restarted": 1
  }
}`}
            errors={['401 Missing or invalid cron secret']}
            notes="Protected via x-cron-secret header (env var CRON_SECRET). Not accessible by end-users. All work runs inside a single BEGIN/COMMIT transaction per auction to guarantee ACID correctness."
          />
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 7. JWT Authentication Flow                                 */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="auth">
          <h2>7. JWT Authentication Flow</h2>

          <h3>7.1 Token Design</h3>
          <table>
            <thead><tr><th>Claim</th><th>Value</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>sub</code></td><td>User UUID</td><td>Subject — used for all DB lookups</td></tr>
              <tr><td><code>name</code></td><td>string</td><td>Display name — cached to avoid DB round-trip on every request</td></tr>
              <tr><td><code>role</code></td><td><code>user | admin</code></td><td>Used by Auth Guard for backoffice access</td></tr>
              <tr><td><code>iat</code></td><td>Unix timestamp</td><td>Issued at</td></tr>
              <tr><td><code>exp</code></td><td>iat + 86400</td><td>24-hour expiry. Client must re-login after expiry.</td></tr>
            </tbody>
          </table>

          <h3>7.2 Token Lifecycle</h3>
          <ol>
            <li>Client calls <code>POST /api/auth/login</code> or <code>POST /api/auth/register</code>.</li>
            <li>Server verifies credentials → signs JWT with <code>HS256</code> using <code>JWT_SECRET</code> env var.</li>
            <li>Token returned in response body <strong>and</strong> set as <code>httpOnly; Secure; SameSite=None</code> cookie. <strong>Note:</strong> <code>SameSite=None</code> (not <code>Strict</code>) is required so the cookie is sent inside iframes (e.g. preview/staging environments) and on cross-site navigations. <code>Secure</code> is mandatory when using <code>SameSite=None</code>.</li>
            <li>The client also sets the token in <code>localStorage</code> as a belt-and-suspenders fallback for environments where cookies are blocked.</li>
            <li>After login, the client performs a <strong>hard navigation</strong> (<code>window.location.href</code>) rather than a client-side router push, ensuring the fresh cookie is included in the browser&apos;s very first request to the destination route.</li>
            <li>For every subsequent API request, client sends <code>Authorization: Bearer &lt;token&gt;</code> header.</li>
            <li><code>middleware.js</code> reads the cookie and verifies it via <code>jose</code> on every matched route.</li>
            <li>Verified payload is attached to the request as <code>request.user</code> for use inside route handlers.</li>
            <li>On expiry or logout, cookie is cleared and client redirects to <code>/login</code>.</li>
          </ol>

          <h3>7.3 Environment Variables Required</h3>
          <table>
            <thead><tr><th>Variable</th><th>Description</th></tr></thead>
            <tbody>
              <tr><td><code>JWT_SECRET</code></td><td>Min 32-char random string. Used to sign all tokens.</td></tr>
              <tr><td><code>JWT_EXPIRY</code></td><td>Token lifetime. Default: <code>86400</code> (24h in seconds).</td></tr>
            </tbody>
          </table>
        </section>

        {/* ═���════════════════════════════════════════════════════════ */}
        {/* 8. Middleware Guards                                       */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="guards">
          <h2>8. Middleware Guards</h2>
          <p>
            All routing protection is centralised in a single <code>middleware.js</code> file at the
            project root. Next.js executes this before any route handler or page renders.
          </p>

          <h3>8.1 Route Classification</h3>
          <p className="text-xs text-[var(--muted-foreground)] mb-3">
            All protected routes must appear in <code>config.matcher</code> — middleware only runs on matched paths. Missing a route from <code>matcher</code> means middleware is never invoked on it, so logged-out users are not redirected.
          </p>
          <table>
            <thead><tr><th>Route Pattern</th><th>Guard Type</th><th>Rule</th></tr></thead>
            <tbody>
              <tr><td><code>/login</code>, <code>/register</code></td><td>Guest Guard</td><td>If JWT is valid → redirect to <code>/auctions</code>. Authenticated users must not see login.</td></tr>
              <tr><td><code>/auctions/**</code>, <code>/profile/**</code>, <code>/bidding/**</code>, <code>/bids/**</code></td><td>Dashboard Auth Guard</td><td>If no valid JWT → redirect to <code>/login?from=pathname</code>. All four paths must be in <code>config.matcher</code>.</td></tr>
              <tr><td><code>/backoffice/**</code></td><td>Admin Guard</td><td>If no valid JWT → redirect to <code>/login</code>. If JWT role !== &apos;admin&apos; → redirect to <code>/auctions</code>.</td></tr>
              <tr><td><code>/api/auth/**</code></td><td>None (public)</td><td>No middleware restriction. Validation inside route handler.</td></tr>
              <tr><td><code>/api/admin/**</code></td><td>API Admin Guard</td><td>If no valid JWT or role !== &apos;admin&apos; → return <code>401 JSON</code>. Never redirect.</td></tr>
              <tr><td><code>/api/cron/**</code></td><td>Cron Secret Guard</td><td>Check <code>x-cron-secret</code> header equals <code>CRON_SECRET</code> env var. No JWT involved.</td></tr>
              <tr><td><code>/docs/**</code></td><td>None (public)</td><td>Documentation is public.</td></tr>
            </tbody>
          </table>

          <h3>8.2 Logout Redirect Strategy</h3>
          <blockquote>
            After <code>POST /api/auth/logout</code> clears the cookie, the client must redirect using <strong><code>window.location.href = &apos;/&apos;</code></strong> — a hard full-page navigation. Using <code>router.push()</code> (Next.js soft navigation) leaves the previous page in the client-side router cache. The browser then serves the cached page without re-running middleware, making the user appear still logged in. A hard navigation forces a fresh HTTP request that middleware evaluates with no cookie present.
          </blockquote>

          <h3>8.2 Runtime Constraint — Edge Runtime</h3>
          <blockquote>
            <strong>middleware.js runs on the Next.js Edge Runtime, not Node.js.</strong> This means
            Node.js-only libraries (e.g. <code>jsonwebtoken</code>, which relies on Node crypto) cannot
            be used here. JWT verification in middleware <strong>must</strong> use <code>jose</code>
            (the <code>jwtVerify</code> function from the <code>jose</code> package) which is fully
            Edge-compatible. API route handlers (<code>app/api/**</code>) run on Node.js and may
            continue to use <code>jsonwebtoken</code>.
          </blockquote>

          <h3>8.3 Middleware Logic (pseudo-code)</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`// Uses jose jwtVerify — Edge Runtime compatible
export async function middleware(request) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get('ac_token')?.value

  // Guest guard
  if (isGuestRoute(pathname)) {
    if (token && await verifyEdgeToken(token)) return redirect('/auctions')
    return NextResponse.next()
  }

  // Cron guard (before auth guard so cron routes are not JWT-checked)
  if (pathname.startsWith('/api/cron/')) {
    const secret = request.headers.get('x-cron-secret')
    if (secret !== process.env.CRON_SECRET) return jsonError(401)
    return NextResponse.next()
  }

  // Auth guard (pages + APIs)
  if (isProtectedRoute(pathname)) {
    if (!token) return isApiRoute(pathname) ? jsonError(401) : redirect('/login')
    const payload = verifyJWT(token)
    if (!payload) return isApiRoute(pathname) ? jsonError(401) : redirect('/login')

    // Admin guard
    if (isAdminRoute(pathname) && payload.role !== 'admin') {
      return isApiRoute(pathname) ? jsonError(403) : redirect('/auctions')
    }

    // Attach user to request headers for route handlers
    const headers = new Headers(request.headers)
    headers.set('x-user-id',   payload.sub)
    headers.set('x-user-name', payload.name)
    headers.set('x-user-role', payload.role)
    return NextResponse.next({ request: { headers } })
  }

  return NextResponse.next()
}`}
          </pre>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 9. Real-Time Event Topology (Pusher)                       */}
        {/* ═════════════════════��═══════════════════════���════════════ */}
        <section id="pusher">
          <h2>9. Real-Time Event Topology (Pusher)</h2>
          <p>
            Pusher Channels is used for all server-to-client real-time events. The server
            <strong>publishes</strong> only — never subscribes. Clients subscribe on page load.
          </p>

          <h3>9.1 Channel Design</h3>
          <p className="text-xs text-[var(--muted-foreground)] mb-3">
            The <code>private-</code> prefix is mandatory on per-auction channels. Pusher JS routes subscriptions to <code>private-*</code> channels through the configured auth endpoint before allowing the connection. Without it, the client subscribes to an unguarded public channel that the server never triggers on — events are sent to <code>private-auction-X</code> but the client is listening on <code>auction-X</code>.
          </p>
          <table>
            <thead><tr><th>Channel</th><th>Type</th><th>Subscribers</th><th>Notes</th></tr></thead>
            <tbody>
              <tr><td><code>global-auction</code></td><td>Public</td><td>All authenticated clients</td><td>Global auction feed — new listings, closures, restarts</td></tr>
              <tr><td><code>private-auction-[id]</code></td><td>Private</td><td>Clients viewing a specific auction</td><td>Per-auction bid updates. Requires auth via <code>POST /api/pusher/auth</code>. Client must use <code>channelAuthorization: &#123; endpoint: &apos;/api/pusher/auth&apos;, transport: &apos;ajax&apos; &#125;</code> — not the deprecated <code>authEndpoint</code> option.</td></tr>
            </tbody>
          </table>

          <h3>9.2 Pusher Auth Endpoint</h3>
          <blockquote>
            <code>POST /api/pusher/auth</code> must return the raw Pusher auth object: <code>{'{"auth":"app_key:signature"}'}</code>. <strong>Do NOT wrap it in the standard <code>jsonSuccess()</code> envelope</strong> — Pusher JS expects the auth token at the top level of the response body. Wrapping it causes the client to silently fail the auth handshake and the subscription never completes.
          </blockquote>

          <h3>9.3 Event Catalogue</h3>
          <table>
            <thead><tr><th>Event Name</th><th>Channel</th><th>Trigger</th><th>Payload</th><th>Traces to</th></tr></thead>
            <tbody>
              <tr>
                <td><code>bid:placed</code></td>
                <td><code>private-auction-[id]</code></td>
                <td><code>POST /api/auctions/:id/bids</code> success</td>
                <td><code>{'{ auctionId, bidId, bidderId, amount, newCurrentPrice, placedAt }'}</code></td>
                <td>FR-15, FR-16</td>
              </tr>
              <tr>
                <td><code>auction:closed</code></td>
                <td><code>private-auction-[id]</code></td>
                <td>Cron closes auction with winner</td>
                <td><code>{'{ auctionId, winnerId, winningAmount }'}</code></td>
                <td>FR-19, FR-22</td>
              </tr>
              <tr>
                <td><code>auction:restarted</code></td>
                <td><code>private-auction-[id]</code></td>
                <td>Cron restarts empty auction</td>
                <td><code>{'{ auctionId, newCloseAt }'}</code></td>
                <td>FR-20, FR-21</td>
              </tr>
            </tbody>
          </table>

          <h3>9.4 Environment Variables Required</h3>
          <table>
            <thead><tr><th>Variable</th><th>Description</th></tr></thead>
            <tbody>
              <tr><td><code>PUSHER_APP_ID</code></td><td>Pusher application ID</td></tr>
              <tr><td><code>PUSHER_KEY</code></td><td>Public Pusher key (safe to expose to client)</td></tr>
              <tr><td><code>PUSHER_SECRET</code></td><td>Server-side secret. Never exposed to client.</td></tr>
              <tr><td><code>PUSHER_CLUSTER</code></td><td>e.g. <code>eu</code>, <code>mt1</code>, <code>ap1</code></td></tr>
              <tr><td><code>NEXT_PUBLIC_PUSHER_KEY</code></td><td>Same as PUSHER_KEY — exposed to browser via Next.js public prefix</td></tr>
              <tr><td><code>NEXT_PUBLIC_PUSHER_CLUSTER</code></td><td>Same as PUSHER_CLUSTER</td></tr>
            </tbody>
          </table>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 10. Vercel Cron Strategy                                   */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="cron">
          <h2>10. Vercel Cron Strategy</h2>

          <h3>10.1 Schedule</h3>
          <p>
            A single cron job fires <strong>every minute</strong> (<code>* * * * *</code>) and
            calls <code>POST /api/cron/process-auctions</code>. This is the finest granularity
            Vercel Cron supports. It means auctions close within at most 60 seconds of their
            scheduled <code>close_at</code> time.
          </p>

          <h3>10.2 vercel.json Configuration</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`{
  "crons": [
    {
      "path": "/api/cron/process-auctions",
      "schedule": "* * * * *"
    }
  ]
}`}
          </pre>

          <h3>10.3 Cron Handler Algorithm</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`// Pseudocode — runs inside a DB transaction per auction
SELECT * FROM auctions
WHERE status = 'ACTIVE' AND close_at <= NOW()
FOR UPDATE SKIP LOCKED;   -- prevents race conditions if cron overlaps

FOR EACH auction:
  SELECT top bid (highest amount, earliest placed_at for ties)
  FROM bids WHERE auction_id = auction.id AND cycle = auction.cycle_count

  IF top_bid EXISTS:
    UPDATE auctions SET status='CLOSED', winner_id=top_bid.bidder_id
    PUBLISH pusher: auction:closed
    QUEUE email: winner notification + seller notification

  ELSE (no bids — restart indefinitely):
    UPDATE auctions SET
      status='ACTIVE',
      open_at=NOW(),
      close_at=NOW() + INTERVAL '5 minutes',
      cycle_count=cycle_count + 1
    PUBLISH pusher: auction:restarted`}
          </pre>

          <h3>10.4 ACID Guarantees</h3>
          <ul>
            <li><strong>Atomicity:</strong> Each auction update is a single transaction — either it closes/restarts fully or it does not change at all.</li>
            <li><strong>Consistency:</strong> <code>FOR UPDATE SKIP LOCKED</code> ensures two overlapping cron fires never process the same auction row simultaneously.</li>
            <li><strong>Isolation:</strong> Each auction is processed in its own transaction at <code>READ COMMITTED</code> isolation level.</li>
            <li><strong>Durability:</strong> Neon PostgreSQL WAL ensures all committed changes survive server restarts.</li>
          </ul>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 11. SMTP Mail System                                       */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="mail">
          <h2>11. SMTP Mail System Design</h2>

          <h3>11.1 Mail Templates</h3>
          <table>
            <thead><tr><th>Template Key</th><th>Trigger</th><th>Recipients</th><th>Variables</th><th>Traces to</th></tr></thead>
            <tbody>
              <tr><td><code>welcome</code></td><td>Successful registration</td><td>New user</td><td><code>name</code></td><td>FR-07</td></tr>
              <tr><td><code>NEW_AUCTION</code></td><td><code>POST /api/auctions</code> — auction created</td><td>All active users except the seller</td><td><code>auctionTitle, sellerName, startingPrice, closeAt, auctionUrl</code></td><td>FR-32</td></tr>
              <tr><td><code>NEW_BID</code></td><td><code>POST /api/auctions/[id]/bids</code> — bid placed</td><td>Auction creator + all prior bidders (excluding current bidder)</td><td><code>auctionTitle, bidderName, bidAmount, bidCount, closeAt, auctionUrl</code></td><td>FR-33</td></tr>
              <tr><td><code>WINNER</code></td><td>Cron closes auction with winner</td><td>Winning bidder</td><td><code>auctionTitle, winnerName, winningAmount, auctionUrl</code></td><td>FR-19, FR-23</td></tr>
              <tr><td><code>LOSER</code></td><td>Cron closes auction with winner</td><td>All non-winning bidders</td><td><code>auctionTitle, winnerAmount, auctionUrl</code></td><td>FR-19, FR-23</td></tr>
              <tr><td><code>RESTARTED</code></td><td>Cron restarts auction (zero bids)</td><td>Auction creator + all previous bidders</td><td><code>auctionTitle, newCloseAt, auctionUrl</code></td><td>FR-24</td></tr>
            </tbody>
          </table>

          <h3>11.2 Fire-and-Forget with Audit Log</h3>
          <p>
            Per FR-24, email failures must not block the auction workflow. The design is:
          </p>
          <ol>
            <li>Insert a row into <code>email_log</code> with <code>status='PENDING'</code>, the <code>template</code> name, <code>recipient</code>, and <code>subject</code> — before the SMTP call, so the row always exists.</li>
            <li>Attempt to send immediately via Nodemailer in a <code>try/catch</code>.</li>
            <li>On success: update <code>email_log</code> row to <code>status='SENT'</code>, set <code>sent_at=NOW()</code>.</li>
            <li>On failure: update <code>email_log</code> row to <code>status='FAILED'</code>, store <code>last_error=err.message</code>, increment <code>attempts</code>. The main auction workflow is unaffected.</li>
            <li>The <code>template</code> column is <code>NOT NULL</code> — every <code>queueAndSend()</code> call must supply one of: <code>NEW_AUCTION</code>, <code>NEW_BID</code>, <code>WINNER</code>, <code>LOSER</code>, <code>RESTARTED</code>.</li>
          </ol>
          <h3>11.3 Template Subjects</h3>
          <table>
            <thead><tr><th>Template</th><th>Subject line</th><th>Trigger</th></tr></thead>
            <tbody>
              <tr><td><code>NEW_AUCTION</code></td><td><code>New auction: {"{auctionTitle}"}</code></td><td><code>POST /api/auctions</code> — sent to all active users (excluding seller)</td></tr>
              <tr><td><code>NEW_BID</code></td><td><code>New bid on: {"{auctionTitle}"}</code></td><td><code>POST /api/auctions/[id]/bids</code> — sent to creator + prior bidders (excluding current bidder)</td></tr>
              <tr><td><code>WINNER</code></td><td><code>You won: {"{auctionTitle}"}</code></td><td>Cron closes auction with bids — sent to highest bidder</td></tr>
              <tr><td><code>LOSER</code></td><td><code>You were outbid: {"{auctionTitle}"}</code></td><td>Cron closes auction with bids — sent to all non-winning bidders</td></tr>
              <tr><td><code>RESTARTED</code></td><td><code>Auction extended: {"{auctionTitle}"}</code></td><td>Cron restarts auction (no bids) — sent to creator + all previous bidders</td></tr>
            </tbody>
          </table>

          <h3>11.3 Environment Variables Required</h3>
          <table>
            <thead><tr><th>Variable</th><th>Description</th></tr></thead>
            <tbody>
              <tr><td><code>SMTP_HOST</code></td><td>SMTP server hostname (e.g. <code>smtp.gmail.com</code>)</td></tr>
              <tr><td><code>SMTP_PORT</code></td><td>SMTP port (e.g. <code>587</code> for STARTTLS)</td></tr>
              <tr><td><code>SMTP_USER</code></td><td>SMTP authentication username</td></tr>
              <tr><td><code>SMTP_PASS</code></td><td>SMTP authentication password / app password</td></tr>
              <tr><td><code>SMTP_FROM</code></td><td>From address (e.g. <code>noreply@auctioncloud.app</code>)</td></tr>
            </tbody>
          </table>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 12. Error Handling & Response Envelope                     */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="errors">
          <h2>12. Error Handling &amp; Response Envelope</h2>
          <p>
            Every API response — success or failure — uses the same JSON envelope shape. This
            makes client-side handling predictable and is a RESTful industry standard.
          </p>

          <h3>12.1 Response Envelope</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`// SUCCESS
{
  "success": true,
  "data": { /* resource or operation result */ },
  "message": "Human-readable description"
}

// ERROR
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",       // machine-readable code
    "message": "Human-readable error",
    "fields": {                        // only present for 422
      "name": "Name is already taken",
      "password": "Must be at least 8 characters"
    }
  }
}`}
          </pre>

          <h3>12.2 HTTP Status Code Map</h3>
          <table>
            <thead><tr><th>Status</th><th>Code</th><th>When Used</th></tr></thead>
            <tbody>
              <tr><td><code>200</code></td><td>OK</td><td>Successful GET, successful action with no creation</td></tr>
              <tr><td><code>201</code></td><td>Created</td><td>Successful POST that creates a resource (register, auction, bid)</td></tr>
              <tr><td><code>204</code></td><td>No Content</td><td>Successful DELETE or logout</td></tr>
              <tr><td><code>400</code></td><td>Bad Request</td><td>Malformed JSON, missing required body</td></tr>
              <tr><td><code>401</code></td><td>Unauthorized</td><td>Missing or expired JWT</td></tr>
              <tr><td><code>403</code></td><td>Forbidden</td><td>Valid JWT but insufficient role/permission</td></tr>
              <tr><td><code>404</code></td><td>Not Found</td><td>Resource does not exist</td></tr>
              <tr><td><code>409</code></td><td>Conflict</td><td>Business rule violation (duplicate name, active seller/bidder)</td></tr>
              <tr><td><code>422</code></td><td>Unprocessable Entity</td><td>Input fails schema validation — always includes <code>fields</code></td></tr>
              <tr><td><code>500</code></td><td>Internal Server Error</td><td>Unexpected server error. Error detail never leaked to client in production.</td></tr>
            </tbody>
          </table>

          <h3>12.2b Route Handler Rule</h3>
          <blockquote>
            Route handlers <strong>must</strong> call <code>jsonSuccess()</code>, <code>jsonError()</code>,
            or <code>jsonFromAppError()</code> from <code>lib/response.js</code> — never the bare
            <code>success()</code> / <code>error()</code> variants. The bare variants return plain
            JavaScript objects; Next.js route handlers require a <code>Response</code> object.
            The <code>json*</code> variants wrap the envelope in <code>NextResponse.json()</code>
            with the correct HTTP status code.
          </blockquote>

          <h3>12.3 Application Error Codes</h3>
          <p className="text-xs text-[var(--muted-foreground)] mb-3">
            Canonical codes defined in <code>lib/errors.js</code> — frozen at runtime. These are the values returned in the <code>code</code> field of every error envelope.
          </p>
          <table>
            <thead><tr><th>Code</th><th>HTTP</th><th>Description</th></tr></thead>
            <tbody>
              <tr><td><code>VALIDATION_FAILED</code></td><td>400</td><td>Zod schema validation failed — always includes <code>details</code> array of field errors</td></tr>
              <tr><td><code>AUTH_MISSING</code></td><td>401</td><td>No JWT token present in the request (no header, no cookie) — thrown by <code>withAuth</code></td></tr>
              <tr><td><code>AUTH_INVALID</code></td><td>401</td><td>JWT token present but signature verification failed or payload is malformed</td></tr>
              <tr><td><code>AUTH_EXPIRED</code></td><td>401</td><td>JWT signature is valid but the token has passed its expiry time</td></tr>
              <tr><td><code>FORBIDDEN</code></td><td>403</td><td>Authenticated but insufficient role/permission</td></tr>
              <tr><td><code>NOT_FOUND</code></td><td>404</td><td>Requested resource does not exist in the database</td></tr>
              <tr><td><code>DUPLICATE_EMAIL</code></td><td>409</td><td>Registration attempted with an email that already exists</td></tr>
              <tr><td><code>AUCTION_CLOSED</code></td><td>409</td><td>Bid placed on an auction whose <code>close_at</code> timestamp has passed</td></tr>
              <tr><td><code>AUCTION_NOT_ACTIVE</code></td><td>409</td><td>Operation requires ACTIVE auction but it is in a different status</td></tr>
              <tr><td><code>BID_TOO_LOW</code></td><td>400</td><td>Bid amount is not strictly greater than the auction&apos;s current price</td></tr>
              <tr><td><code>BID_SELF</code></td><td>400</td><td>Bidder is the same user who created the auction (self-bidding prohibited)</td></tr>
              <tr><td><code>SERVER_ERROR</code></td><td>500</td><td>Unexpected server-side error — catch-all for unhandled exceptions</td></tr>
              <tr><td><code>CRON_UNAUTHORIZED</code></td><td>401</td><td>Request to cron endpoint without a valid <code>x-cron-secret</code> header</td></tr>
              <tr><td><code>RATE_LIMITED</code></td><td>429</td><td>Too many requests from this IP in the configured time window</td></tr>
            </tbody>
          </table>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 13. Request Validation Strategy                            */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="validation">
          <h2>13. Request Validation Strategy</h2>
          <p>
            All incoming request bodies and query parameters are validated using <strong>Zod</strong>
            schemas defined per-route before any business logic executes. Invalid input always
            returns <code>422</code> with field-level error messages.
          </p>

          <h3>13.1 Schema Examples</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`// lib/validate.js  — all schemas live here, no per-route validator files
import { z } from 'zod'

export const registerSchema = z.object({
  name:     z.string().min(2).max(100).trim(),
  email:    z.string().email().toLowerCase().trim(),
  password: z.string().min(8).max(128),
})

export const loginSchema = z.object({
  email:    z.string().email().toLowerCase().trim(),
  password: z.string().min(1, 'Password is required'),
})

// Auction body uses snake_case to match the database column name
export const createAuctionSchema = z.object({
  title:          z.string().min(3).max(255).trim(),
  description:    z.string().max(2000).trim().optional(),
  starting_price: z.number().positive().multipleOf(0.01),
})

export const placeBidSchema = z.object({
  amount: z.number().positive().multipleOf(0.01),
})`}
          </pre>

          <h3>13.2 Validation Helper</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-3 text-xs font-mono text-[var(--brand)] overflow-x-auto">
{`// lib/validate.js  — never throws; callers check result.ok
export function validate(schema, data) {
  const result = schema.safeParse(data)
  if (result.success) return { ok: true, data: result.data }
  const errors = result.error.issues.map((issue) => ({
    field:   issue.path.join('.') || '_root',
    message: issue.message,
  }))
  return { ok: false, errors }
}
// Usage in route handler:
// const result = validate(createAuctionSchema, await req.json())
// if (!result.ok) return jsonError('Validation failed', 'VALIDATION_FAILED', 400, result.errors)`}
          </pre>
        </section>

        {/* ═════════════════════════��════════════════════════════════ */}
        {/* 14. Testing Architecture                                   */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="testing">
          <h2>14. Testing Architecture</h2>

          <h3>14.1 Test Framework</h3>
          <table>
            <thead><tr><th>Layer</th><th>Tool</th><th>Scope</th></tr></thead>
            <tbody>
              <tr><td>Unit Tests</td><td>Vitest</td><td>Pure service functions, validators, helpers — no HTTP, no DB</td></tr>
              <tr><td>Feature/Integration Tests</td><td>Vitest + MSW (Mock Service Worker)</td><td>Full API request → response, with a test Neon database</td></tr>
              <tr><td>Backoffice Test Runner</td><td>Custom UI panel at <code>/backoffice/tests</code></td><td>Trigger test suites from UI, display pass/fail results (FR-27)</td></tr>
            </tbody>
          </table>

          <h3>14.2 Unit Test Coverage Targets</h3>
          <table>
            <thead><tr><th>Module</th><th>Target Coverage</th><th>Key Scenarios</th></tr></thead>
            <tbody>
              <tr><td><code>auction.service.js</code></td><td>90%</td><td>Winner determination (normal, tie-break), restart logic, ACID transaction</td></tr>
              <tr><td><code>bid.service.js</code></td><td>90%</td><td>All bids stored, highest bid detection, inactive auction rejection</td></tr>
              <tr><td><code>user.service.js</code></td><td>85%</td><td>Registration uniqueness, deregistration guards (active seller, active bidder)</td></tr>
              <tr><td><code>auth.js</code></td><td>100%</td><td>JWT sign, verify, expiry, tampered token</td></tr>
              <tr><td><code>validate.js</code></td><td>100%</td><td>All schema rules, field-level errors</td></tr>
            </tbody>
          </table>

          <h3>14.3 Feature Test Scenarios</h3>
          <table>
            <thead><tr><th>Test ID</th><th>Scenario</th><th>Traces to</th></tr></thead>
            <tbody>
              <tr><td><code>FT-01</code></td><td>Register → login → get profile → logout full flow</td><td>FR-01, FR-03, FR-04</td></tr>
              <tr><td><code>FT-02</code></td><td>Register duplicate name returns 409 NAME_TAKEN</td><td>FR-02</td></tr>
              <tr><td><code>FT-03</code></td><td>Create auction → verify Pusher auction:new event published</td><td>FR-08, FR-10</td></tr>
              <tr><td><code>FT-04</code></td><td>Place bid → verify stored → verify Pusher auction:bid_updated if highest</td><td>FR-13, FR-14, FR-15</td></tr>
              <tr><td><code>FT-05</code></td><td>Cron fires on expired auction with bids → correct winner selected (tie-break verified)</td><td>FR-17, FR-18</td></tr>
              <tr><td><code>FT-06</code></td><td>Cron fires on expired auction with no bids → auction restarted with new close_at, cycle_count incremented</td><td>FR-20, FR-21</td></tr>
              <tr><td><code>FT-07</code></td><td>Deregister active seller returns 409 ACTIVE_SELLER</td><td>FR-06</td></tr>
              <tr><td><code>FT-08</code></td><td>Deregister active highest bidder returns 409 ACTIVE_BIDDER</td><td>FR-06</td></tr>
              <tr><td><code>FT-09</code></td><td>Invalid JWT on protected route returns 401</td><td>FR-04</td></tr>
              <tr><td><code>FT-10</code></td><td>Non-admin accessing /backoffice returns 403</td><td>FR-25</td></tr>
            </tbody>
          </table>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 15. Data Flow Diagrams                                     */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="dataflow">
          <h2>15. Data Flow Diagrams</h2>

          <h3>15.1 Bid Placement Flow</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-4 text-xs font-mono text-[var(--brand)] overflow-x-auto leading-relaxed">
{`Client
  │
  ├─[1]─► POST /api/auctions/:id/bids  { amount }
  │         │
  │       middleware.js ──── verify JWT ──── attach user to request headers
  │         │
  │       route.js ──── validate body (Zod)
  │         │
  │       bid.service.js
  │         ├─[2]─► DB: SELECT auction WHERE id=:id AND status='ACTIVE'
  │         │         └── if not found / not ACTIVE → throw AUCTION_NOT_ACTIVE
  │         ├─[3]─► DB: INSERT INTO bids (auction_id, bidder_id, amount, cycle, placed_at)
  │         ├─[4]─► DB: SELECT max bid for this auction/cycle
  │         └─[5]─► if new bid IS highest:
  │                   pusher.trigger('auction-[id]', 'auction:bid_updated', payload)
  │
  └─[6]─◄ 201 { success: true, data: { bid, is_highest } }`}
          </pre>

          <h3>15.2 Auction Lifecycle Flow (Cron)</h3>
          <pre className="bg-[var(--surface)] border border-[var(--border)] rounded p-4 text-xs font-mono text-[var(--brand)] overflow-x-auto leading-relaxed">
{`Vercel Cron (every minute)
  │
  ├─[1]─► POST /api/cron/process-auctions
  │         │
  │       route.js ──── verify x-cron-secret header
  │         │
  │       cron.service.js
  │         ├─[2]─► BEGIN TRANSACTION
  │         ├─[3]─► SELECT auctions WHERE status='ACTIVE' AND close_at <= NOW()
  │         │         FOR UPDATE SKIP LOCKED
  │         │
  │         └─ FOR EACH expired auction:
  │               ├─[4]─► SELECT top bid (highest amount, earliest placed_at)
  │               │
  │               ├── IF bids found (CLOSE path):
  │               │     ├─[5a]─► UPDATE auction SET status='CLOSED', winner_id=...
  │               │     ��─[6a]─► COMMIT
  │               │     ├─[7a]─► pusher: auction:closed
  │               │     └─[8a]─► mail: winner + seller emails (async, non-blocking)
  │               │
  │               └── IF no bids (RESTART path — repeats indefinitely):
  │                     ├─[5b]─► UPDATE auction SET status='ACTIVE',
  │                     │                open_at=NOW(), close_at=NOW()+5min,
  │                     │                cycle_count=cycle_count+1
  │                     ├─[6b]─► COMMIT
  │                     └─[7b]─► pusher: auction:restarted { new_close_at, cycle_count }
  │
  └─[9]─◄ 200 { processed, closed_with_winner, restarted }`}
          </pre>
        </section>

        {/* ════════════════════════════════════════���═════════════════ */}
        {/* 16. Environment Variables Reference                        */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="envvars">
          <h2>16. Environment Variables — Complete Reference</h2>
          <p>
            The table below is the <strong>single source of truth</strong> for every environment
            variable required by the AS. This list is also what <code>GET /api/admin/env</code>
            uses to build the status board — if a new variable is added to the system, it must be
            added here first. Traces to FR-29.
          </p>
          <table>
            <thead>
              <tr><th>Variable</th><th>Category</th><th>Required</th><th>Exposed to Browser</th><th>Description</th></tr>
            </thead>
            <tbody>
              <tr><td><code>DATABASE_URL</code></td><td>Database</td><td>Yes</td><td>No</td><td>Neon PostgreSQL connection string (production). Format: <code>postgres://user:pass@host/db?sslmode=require</code></td></tr>
              <tr><td><code>TEST_DATABASE_URL</code></td><td>Database</td><td>Sandbox tests only</td><td>No</td><td>Separate Neon connection string for the isolated test database. Must point to a different database/schema than <code>DATABASE_URL</code>. Required for FR-34 Sandbox mode.</td></tr>
              <tr><td><code>JWT_SECRET</code></td><td>Auth</td><td>Yes</td><td>No</td><td>Min 32-char random string. Used by <code>jsonwebtoken</code> to sign and verify all tokens. Rotate immediately on breach.</td></tr>
              <tr><td><code>JWT_EXPIRY</code></td><td>Auth</td><td>No (default: 86400)</td><td>No</td><td>Token lifetime in seconds. Defaults to 86400 (24 hours).</td></tr>
              <tr><td><code>CRON_SECRET</code></td><td>Cron</td><td>Yes</td><td>No</td><td>Shared secret sent as <code>x-cron-secret</code> header by Vercel Cron to authenticate the cron endpoint. Must match exactly.</td></tr>
              <tr><td><code>PUSHER_APP_ID</code></td><td>Pusher</td><td>Yes</td><td>No</td><td>Pusher application ID. Found in Pusher dashboard → App Keys.</td></tr>
              <tr><td><code>PUSHER_KEY</code></td><td>Pusher</td><td>Yes</td><td>No (server-side alias)</td><td>Pusher public key. Used server-side only via this variable name.</td></tr>
              <tr><td><code>PUSHER_SECRET</code></td><td>Pusher</td><td>Yes</td><td>No</td><td>Pusher server secret. Never expose to the browser. Used to authenticate server-side channel triggers.</td></tr>
              <tr><td><code>PUSHER_CLUSTER</code></td><td>Pusher</td><td>Yes</td><td>No (server-side alias)</td><td>Pusher cluster region, e.g. <code>eu</code>, <code>mt1</code>, <code>ap1</code>.</td></tr>
              <tr><td><code>NEXT_PUBLIC_PUSHER_KEY</code></td><td>Pusher</td><td>Yes</td><td>Yes</td><td>Same value as <code>PUSHER_KEY</code>. The <code>NEXT_PUBLIC_</code> prefix makes it available in browser bundles for the client-side Pusher subscription.</td></tr>
              <tr><td><code>NEXT_PUBLIC_PUSHER_CLUSTER</code></td><td>Pusher</td><td>Yes</td><td>Yes</td><td>Same value as <code>PUSHER_CLUSTER</code>. Browser-exposed for client-side Pusher init.</td></tr>
              <tr><td><code>SMTP_HOST</code></td><td>SMTP</td><td>Yes</td><td>No</td><td>SMTP server hostname, e.g. <code>smtp.gmail.com</code>, <code>smtp.resend.com</code>, <code>smtp.sendgrid.net</code>.</td></tr>
              <tr><td><code>SMTP_PORT</code></td><td>SMTP</td><td>Yes</td><td>No</td><td>SMTP port. Use <code>587</code> for STARTTLS (recommended) or <code>465</code> for SSL.</td></tr>
              <tr><td><code>SMTP_USER</code></td><td>SMTP</td><td>Yes</td><td>No</td><td>SMTP authentication username (usually the from-address or an API key username).</td></tr>
              <tr><td><code>SMTP_PASS</code></td><td>SMTP</td><td>Yes</td><td>No</td><td>SMTP authentication password or app password. Store as a Vercel encrypted secret.</td></tr>
              <tr><td><code>SMTP_FROM</code></td><td>SMTP</td><td>Yes</td><td>No</td><td>The sender address for all outbound emails, e.g. <code>noreply@auctioncloud.app</code>.</td></tr>
              <tr><td><code>ADMIN_RESET_PASSPHRASE</code></td><td>Admin Safety</td><td>Yes</td><td>No</td><td>A secret passphrase required to authorise the DB reset operation (FR-32, NFR-14). Must be set before the Settings panel can be used for destructive operations.</td></tr>
              <tr><td><code>NEXT_PUBLIC_APP_URL</code></td><td>App</td><td>No (default: localhost)</td><td>Yes</td><td>The canonical public URL of the deployed app, e.g. <code>https://auctioncloud.app</code>. Used for email links and absolute URL generation.</td></tr>
            </tbody>
          </table>
          <blockquote>
            <strong>Security note:</strong> Variables marked <em>Exposed to Browser</em> = No must
            never be prefixed with <code>NEXT_PUBLIC_</code>. Any accidental exposure of
            <code>JWT_SECRET</code>, <code>PUSHER_SECRET</code>, <code>SMTP_PASS</code>, or
            <code>DATABASE_URL</code> requires immediate rotation.
          </blockquote>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 17. Backoffice Settings Panel Design                       */}
        {/* ═══════════════════════════════════════════════��══════════ */}
        <section id="settings">
          <h2>17. Backoffice Settings Panel Design</h2>
          <p>
            The Settings panel lives at <code>/backoffice/settings</code> and is protected by the
            Admin Guard. It is divided into <strong>four tabs</strong>, each calling the relevant
            admin API endpoint on mount or on user action.
          </p>

          <h3>17.1 Tab Structure</h3>
          <table>
            <thead><tr><th>Tab</th><th>Route</th><th>API Called</th><th>Traces to</th></tr></thead>
            <tbody>
              <tr>
                <td><strong>Environment</strong></td>
                <td><code>/backoffice/settings?tab=env</code></td>
                <td><code>GET /api/admin/env</code></td>
                <td>FR-29</td>
              </tr>
              <tr>
                <td><strong>Database</strong></td>
                <td><code>/backoffice/settings?tab=database</code></td>
                <td><code>GET /api/admin/db/status</code>, <code>POST /api/admin/db/migrate</code>, <code>POST /api/admin/db/reset</code></td>
                <td>FR-30, FR-31, FR-32</td>
              </tr>
              <tr>
                <td><strong>Scripts</strong></td>
                <td><code>/backoffice/settings?tab=scripts</code></td>
                <td><code>GET /api/admin/scripts</code>, <code>POST /api/admin/scripts/run</code></td>
                <td>FR-33</td>
              </tr>
              <tr>
                <td><strong>Audit Log</strong></td>
                <td><code>/backoffice/settings?tab=audit</code></td>
                <td><code>GET /api/admin/audit-log</code> (paginated)</td>
                <td>FR-37</td>
              </tr>
            </tbody>
          </table>

          <h3>17.2 Environment Tab — UI Spec</h3>
          <ul>
            <li>Groups variables by category (Auth, Database, Pusher, SMTP, Cron, Admin Safety, App).</li>
            <li>Each variable row shows: variable name (monospace), category badge, and a <strong>green &quot;Set&quot;</strong> or <strong>red &quot;Missing&quot;</strong> status pill. No values shown.</li>
            <li>A summary bar at the top shows: <code>X / Y variables configured</code>. If any are missing, the bar is red with a warning message.</li>
            <li>The system design page (<code>/docs/design#envvars</code>) is linked for setup instructions.</li>
          </ul>

          <h3>17.3 Database Tab — UI Spec</h3>
          <ul>
            <li><strong>Migration Status table:</strong> Shows all migration files from <code>/scripts</code>, with &quot;Applied&quot; (green) or &quot;Pending&quot; (amber) per row, plus applied timestamp where available.</li>
            <li><strong>Table Status table:</strong> Shows each table name, whether it exists, and current row count.</li>
            <li><strong>&quot;Run Migrations&quot; button:</strong> Disabled if no pending migrations. On click: shows inline progress indicator per migration file. On complete: refreshes status table.</li>
            <li><strong>&quot;Reset Database&quot; button:</strong> Styled in red. Opens a danger modal requiring the admin to type the literal string <code>RESET CONFIRMED</code> (validated client-side before calling the API). On API call, the <code>passphrase</code> field sends the value of <code>ADMIN_RESET_PASSPHRASE</code> stored in env — the client never asks the user to type the actual secret passphrase. This ensures the reset can only be triggered from a properly configured server environment.</li>
          </ul>

          <h3>17.4 Scripts Tab — UI Spec</h3>
          <ul>
            <li>Dropdown selector populated from <code>GET /api/admin/scripts</code> listing all files in <code>/scripts</code>.</li>
            <li>Selected script details shown below the dropdown (filename, type badge SQL/JS).</li>
            <li><strong>&quot;Run Script&quot; button:</strong> Submits <code>POST /api/admin/scripts/run</code>. On response, stdout and stderr are rendered in a dark terminal-style output pane below.</li>
            <li>Exit code is shown as a badge: <code>exit 0</code> (green) or <code>exit N</code> (red).</li>
            <li>Execution duration shown in ms.</li>
          </ul>

          <h3>17.5 Audit Log Tab — UI Spec</h3>
          <ul>
            <li>Paginated table showing: timestamp, admin name, action type badge, detail, outcome badge (Success / Failure / Partial), and a &quot;View error&quot; expand for failure rows.</li>
            <li>Filterable by action type via a dropdown.</li>
            <li>Refreshes automatically on each Settings page visit.</li>
          </ul>
        </section>

        {/* ══════════════════════════════════════════════════════════ */}
        {/* 18. Backoffice Test Runner Design                          */}
        {/* ══════════��═══════════════════════════════════════════════ */}
        <section id="testrunner">
          <h2>18. Backoffice Test Runner Design</h2>
          <p>
            The Test Runner lives at <code>/backoffice/tests</code>. It allows an Admin to trigger
            Vitest test suites directly from the browser and view results in real time. Traces to
            FR-27, FR-34, FR-35, FR-36, NFR-15.
          </p>

          <h3>18.1 Execution Modes</h3>
          <table>
            <thead><tr><th>Mode</th><th>Database Used</th><th>Write Operations</th><th>Confirmation Required</th><th>Traces to</th></tr></thead>
            <tbody>
              <tr>
                <td><strong>Sandbox</strong></td>
                <td><code>TEST_DATABASE_URL</code></td>
                <td>All (isolated DB)</td>
                <td>No</td>
                <td>FR-34, NFR-15</td>
              </tr>
              <tr>
                <td><strong>Live</strong></td>
                <td><code>DATABASE_URL</code></td>
                <td>Read-only only (enforced)</td>
                <td>Yes — explicit modal</td>
                <td>FR-34</td>
              </tr>
            </tbody>
          </table>

          <h3>18.2 Test Suite Selector</h3>
          <table>
            <thead><tr><th>Suite Name</th><th>Files Included</th><th>Typical Duration</th></tr></thead>
            <tbody>
              <tr><td><code>unit</code></td><td><code>__tests__/unit/**/*.test.js</code></td><td>Fast (&lt; 5s)</td></tr>
              <tr><td><code>feature</code></td><td><code>__tests__/feature/**/*.test.js</code></td><td>Moderate (5–30s)</td></tr>
              <tr><td><code>all</code></td><td>Both of the above</td><td>Combined</td></tr>
            </tbody>
          </table>

          <h3>18.3 UI Component Spec</h3>
          <ul>
            <li><strong>Suite selector:</strong> Radio group — Unit / Feature / All.</li>
            <li><strong>Mode selector:</strong> Toggle — Sandbox (default) / Live. Live mode shows an amber warning badge.</li>
            <li><strong>Run button:</strong> Disabled if <code>TEST_DATABASE_URL</code> is missing and Sandbox is selected. Shows a <code>Spinner</code> while tests run.</li>
            <li><strong>Live results pane:</strong> As each test file completes, a collapsible file row appears showing pass/fail per test case. Failed tests are highlighted in red with the error message and stack trace expandable inline.</li>
            <li><strong>Summary bar:</strong> Appears at top of results once run completes — shows total tests, passed (green), failed (red), skipped (grey), and total duration.</li>
            <li><strong>Re-run button:</strong> Available after a completed run to re-trigger the same suite/mode without re-configuring.</li>
          </ul>

          <h3>18.4 Server-Side Implementation</h3>
          <ul>
            <li>The <code>POST /api/admin/tests/run</code> handler spawns Vitest as a child process using <code>child_process.spawn</code>.</li>
            <li>For Sandbox mode, the child process inherits all env vars except <code>DATABASE_URL</code>, which is overridden with <code>TEST_DATABASE_URL</code>.</li>
            <li>Vitest is invoked with the <code>--reporter=json</code> flag so output is machine-parseable.</li>
            <li>The collected JSON output is parsed and returned in the standard response envelope.</li>
            <li>The entire execution is wrapped in a <code>try/catch</code> — a Vitest process crash is caught and returned as a <code>500</code> with the stderr output.</li>
            <li>A singleton mutex prevents two test runs from executing simultaneously — a second call while a run is in progress returns <code>503 Test runner already in progress</code>.</li>
          </ul>

          <h3>18.5 Live Mode Safety Enforcement</h3>
          <ul>
            <li>Test files intended to be safe in Live mode must be annotated with a top-of-file comment: <code>// @test-mode: read-only</code>.</li>
            <li>Before spawning Vitest in Live mode, the server scans all feature test files for this annotation. Any file without it is excluded from the Live suite automatically.</li>
            <li>This means Live mode runs a strict subset of the Feature suite — only verified read-only tests. No mutation of production data is possible.</li>
          </ul>
        </section>

        {/* ═════════��════════════════════════════════════════════════ */}
        {/* 19. Bootstrap Setup Wizard                                */}
        {/* ══════════════════════════════════════════════════════════ */}
        <section id="setup-wizard">
          <h2>19. Bootstrap Setup Wizard (FR-38)</h2>
          <p>
            There is a chicken-and-egg problem at first deploy: the database is empty, so no admin user
            can be logged in, yet the Settings panel (which runs migrations and creates the first admin)
            requires an admin JWT. The Bootstrap Setup Wizard resolves this entirely from the landing
            page without any external tooling.
          </p>

          <h3>19.1 Trigger Condition</h3>
          <p>
            On every landing page load, the client calls <code>GET /api/setup/status</code>. The server
            checks whether the <code>schema_migrations</code> table exists <strong>and</strong> at least
            one row with <code>role = &apos;admin&apos;</code> exists in <code>users</code>. If either
            condition is false, the response is <code>{'{ "needed": true }'}</code> and the wizard modal
            is rendered automatically. Once setup is complete the endpoint permanently returns
            <code>{'{ "needed": false }'}</code> and the modal never appears again.
          </p>

          <h3>19.2 Three-Step Flow</h3>
          <ol>
            <li>
              <strong>Step 1 — Verify JWT Secret.</strong> The operator types the value of{' '}
              <code>JWT_SECRET</code> that was set in the server environment. The client posts it to{' '}
              <code>POST /api/setup/verify-secret</code>. The server uses a constant-time byte
              comparison (<code>crypto.timingSafeEqual</code>) to compare the submission against the
              real secret — the secret never leaves the server. On match, the server signs and returns a{' '}
              <em>setup token</em> (JWT, <code>sub: &apos;setup&apos;</code>, 15-minute TTL). The
              setup token is stored in component state only — never in a cookie or localStorage.
            </li>
            <li>
              <strong>Step 2 — Run Migrations.</strong> Using the setup token as a{' '}
              <code>x-setup-token</code> header, the client posts to{' '}
              <code>POST /api/setup/migrate</code>. The server verifies the setup token, then calls the
              same <code>runMigrations()</code> function used by the admin Settings panel. Per-file
              progress is shown inline. On success, the wizard advances to Step 3.
            </li>
            <li>
              <strong>Step 3 — Create First Admin.</strong> The operator provides name, email, and
              password. The client posts to <code>POST /api/setup/create-admin</code> with the setup
              token. The server inserts the user with <code>role = &apos;admin&apos;</code>, signs a
              full JWT, sets it as an httpOnly cookie, and returns a redirect instruction. The wizard
              closes and the browser navigates to <code>/backoffice</code>.
            </li>
          </ol>

          <h3>19.3 Security Properties</h3>
          <ul>
            <li>
              The setup token proves server-level access (knowledge of <code>JWT_SECRET</code>) without
              transmitting the secret to the browser after step 1.
            </li>
            <li>
              All three setup endpoints check for <code>schema_migrations</code> existence plus at
              least one admin — if setup is already complete they return{' '}
              <code>409 SETUP_ALREADY_COMPLETE</code>, making them permanently inert.
            </li>
            <li>
              <code>POST /api/setup/verify-secret</code> uses <code>crypto.timingSafeEqual</code> to
              prevent timing-based secret discovery.
            </li>
            <li>
              The setup endpoints have their own rate limiter: 3 attempts per 15-minute window per IP
              to prevent brute-force on the JWT secret.
            </li>
          </ul>

          <h3>19.4 API Surface</h3>
          <table>
            <thead><tr><th>Endpoint</th><th>Auth</th><th>Purpose</th></tr></thead>
            <tbody>
              <tr><td><code>GET /api/setup/status</code></td><td>None</td><td>Returns <code>{'{ needed: bool }'}</code></td></tr>
              <tr><td><code>POST /api/setup/verify-secret</code></td><td>None (rate-limited)</td><td>Validates JWT_SECRET, returns setup token</td></tr>
              <tr><td><code>POST /api/setup/migrate</code></td><td>Setup token</td><td>Runs all pending migrations</td></tr>
              <tr><td><code>POST /api/setup/create-admin</code></td><td>Setup token</td><td>Creates first admin, returns full JWT cookie</td></tr>
            </tbody>
          </table>
        </section>

        {/* ── Next Step callout ── */}
        <div className="mt-12 p-5 rounded-lg border border-[var(--brand)]/30 bg-[var(--brand-glow)]">
          <p className="text-xs font-mono uppercase tracking-widest text-[var(--brand)] mb-2">Next Step</p>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Once this System Design document is reviewed and approved by all stakeholders, the project
            moves to <strong className="text-foreground">Phase 03 — Implementation Standards</strong>, where
            coding conventions, folder bootstrapping, the actual database migrations, and the first
            working API endpoints will be built.
          </p>
        </div>

      </article>

      {/* ── Right-rail TOC ── */}
      <DocToc items={toc} />
    </div>
  )
}
