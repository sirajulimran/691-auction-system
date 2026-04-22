/**
 * Phase 03 — Implementation Plan
 *
 * This document is the single source of truth for the full
 * step-by-step implementation plan for AuctionCloud AS.
 *
 * Each PART maps to a single implementation session (one message).
 * The developer reads this page first, then implements exactly what
 * is described for that part — nothing more, nothing less.
 *
 * Dependency chain is strictly enforced:
 *   Environment → Database → Lib → Services → Auth → API → Backoffice → Real-time → Testing → Deployment
 */

const toc = [
  { id: 'overview',    label: '1. Overview & Ground Rules'        },
  { id: 'env',         label: '2. Environment Setup'              },
  { id: 'part-index',  label: '3. Implementation Parts Index'     },
  { id: 'part-01',     label: 'Part 01 — Project Scaffold'        },
  { id: 'part-02',     label: 'Part 02 — Database Migrations'     },
  { id: 'part-03',     label: 'Part 03 — Core Lib Layer'          },
  { id: 'part-04',     label: 'Part 04 — Service Layer'           },
  { id: 'part-05',     label: 'Part 05 — Authentication'          },
  { id: 'part-06',     label: 'Part 06 — Middleware & Guards'     },
  { id: 'part-07',     label: 'Part 07 — Auth API Routes'         },
  { id: 'part-08',     label: 'Part 08 — Auction API Routes'      },
  { id: 'part-09',     label: 'Part 09 — Bid API Routes'          },
  { id: 'part-10',     label: 'Part 10 — Pusher Integration'      },
  { id: 'part-11',     label: 'Part 11 — Cron Job'                },
  { id: 'part-12',     label: 'Part 12 — SMTP Mail System'        },
  { id: 'part-13',     label: 'Part 13 — Backoffice Dashboard'    },
  { id: 'part-14',     label: 'Part 14 — Client-Side Early Close' },
  { id: 'part-14',     label: 'Part 14 — Backoffice Settings'     },
  { id: 'part-15',     label: 'Part 15 — Test Runner Panel'       },
  { id: 'part-16',     label: 'Part 16 — Unit Tests'              },
  { id: 'part-17',     label: 'Part 17 — Feature Tests'           },
  { id: 'part-18',     label: 'Part 18 — Public UI (Bidder)'      },
  { id: 'part-19',     label: 'Part 19 — Final Hardening'         },
  { id: 'part-20',     label: 'Part 20 — Bootstrap Setup Wizard'  },
  { id: 'part-21',     label: 'Part 21 — Image Upload & Scheduling' },
  { id: 'conventions', label: '4. Coding Conventions'             },
  { id: 'rules',       label: '5. Implementation Rules'           },
]

/** Reusable pill component for status */
function StatusPill({ status }) {
  const config = {
    pending:     'bg-[var(--surface)] text-[var(--muted-foreground)] border border-[var(--border)]',
    ready:       'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30',
    inprogress:  'bg-amber-500/10 text-amber-400 border border-amber-500/30',
    blocked:     'bg-red-500/10 text-red-400 border border-red-500/30',
  }
  const label = {
    pending:    'Pending',
    ready:      'Ready',
    inprogress: 'In Progress',
    blocked:    'Blocked',
  }
  return (
    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full whitespace-nowrap ${config[status]}`}>
      {label[status]}
    </span>
  )
}

/**
 * A single implementation part card in the index.
 * @param {object} props
 * @param {string} props.id        - Anchor ID
 * @param {string} props.part      - e.g. "Part 01"
 * @param {string} props.title     - Short title
 * @param {string} props.status    - pending | ready | inprogress | blocked
 * @param {string} props.depends   - Comma-separated list of parts this depends on
 * @param {string[]} props.outputs - Files/modules produced by this part
 */
function PartCard({ id, part, title, status, depends, outputs }) {
  return (
    <a href={`#${id}`} className="block group p-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--brand)]/40 hover:bg-[var(--surface-hover)] transition-all">
      <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-mono text-[var(--brand)] font-semibold">{part}</span>
          <span className="text-sm font-semibold text-foreground group-hover:text-[var(--brand)] transition-colors">{title}</span>
        </div>
        <StatusPill status={status} />
      </div>
      {depends && (
        <p className="text-xs text-[var(--muted-foreground)] font-mono mb-1.5">
          <span className="text-[var(--muted-foreground)]/60">depends on: </span>{depends}
        </p>
      )}
      {outputs && outputs.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {outputs.map((o) => (
            <span key={o} className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--accent)] border border-[var(--border)] text-[var(--muted-foreground)]">
              {o}
            </span>
          ))}
        </div>
      )}
    </a>
  )
}

/**
 * A single task row within a part's task list.
 * @param {object} props
 * @param {string} props.id       - Task ID e.g. "P01-T01"
 * @param {string} props.file     - Target file path
 * @param {string} props.action   - CREATE | EDIT | DELETE
 * @param {string} props.what     - What to implement
 * @param {string} [props.traces] - FR/NFR traceability
 */
function Task({ id, file, action, what, traces }) {
  const actionColor = {
    CREATE: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    EDIT:   'bg-amber-500/10 text-amber-400 border-amber-500/30',
    DELETE: 'bg-red-500/10 text-red-400 border-red-500/30',
  }
  return (
    <div className="flex gap-3 py-3 border-b border-[var(--border)] last:border-0">
      <span className="shrink-0 text-[10px] font-mono text-[var(--muted-foreground)] bg-[var(--accent)] border border-[var(--border)] rounded px-1.5 py-0.5 h-fit mt-0.5">
        {id}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${actionColor[action]}`}>{action}</span>
          <code className="text-xs text-[var(--brand)] font-mono">{file}</code>
        </div>
        <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">{what}</p>
        {traces && (
          <p className="text-[10px] font-mono text-[var(--muted-foreground)]/60 mt-1">traces: {traces}</p>
        )}
      </div>
    </div>
  )
}

export default function ImplementationPlanPage() {
  return (
    <article className="doc-content max-w-4xl">

      {/* ── Header ── */}
      <div className="mb-8 pb-6 border-b border-[var(--border)]">
        <p className="text-xs font-mono text-[var(--brand)] uppercase tracking-widest mb-2">
          Phase 03 · Implementation Plan
        </p>
        <h1>Implementation Plan — AuctionCloud AS</h1>
        <p className="mt-2 text-[var(--muted-foreground)] text-base leading-relaxed">
          Complete step-by-step implementation blueprint for the Auction System. This plan is
          divided into 19 sequential parts. Each part is exactly one implementation session.
          Read the relevant part before starting, implement only what it describes, then stop.
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <span className="text-xs font-mono px-2 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
            Phase 03 — In Progress
          </span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Version 1.9.0</span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Last updated: 2026-04-22</span>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">Depends on: Phase 01 v1.7.0 + Phase 02 v1.9.0</span>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* 1. OVERVIEW & GROUND RULES                                 */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="overview">
        <h2>1. Overview &amp; Ground Rules</h2>
        <p>
          This plan translates the approved Phase 01 (Requirements v1.2.0) and Phase 02
          (System Design v1.1.0) into concrete implementation tasks. Before any code is
          written, the following ground rules govern every part.
        </p>

        <h3>1.1 The Golden Rule</h3>
        <blockquote>
          <strong>One message = one part.</strong> When a part says "stop here", stop. Do not
          implement tasks from the next part in the same session. This keeps each session
          reviewable, reversible, and independently testable.
        </blockquote>

        <h3>1.2 Dependency Order</h3>
        <p>
          No part may be started until all parts it depends on are marked complete. The
          dependency chain is:
        </p>
        <table>
          <thead><tr><th>Layer</th><th>Parts</th><th>Must complete before</th></tr></thead>
          <tbody>
            <tr><td>Scaffold &amp; Config</td><td>Part 01</td><td>Everything</td></tr>
            <tr><td>Database Migrations</td><td>Part 02</td><td>Part 03 onward</td></tr>
            <tr><td>Lib (utilities)</td><td>Part 03</td><td>Part 04 onward</td></tr>
            <tr><td>Services</td><td>Part 04</td><td>Part 05 onward</td></tr>
            <tr><td>Auth</td><td>Parts 05, 06, 07</td><td>Part 08 onward</td></tr>
            <tr><td>Core API Routes</td><td>Parts 08, 09</td><td>Parts 10, 11, 12</td></tr>
            <tr><td>Real-time + Cron + Mail</td><td>Parts 10, 11, 12</td><td>Part 13 onward</td></tr>
            <tr><td>Backoffice</td><td>Parts 13, 14, 15</td><td>Parts 16, 17</td></tr>
            <tr><td>Tests</td><td>Parts 16, 17</td><td>Part 18</td></tr>
            <tr><td>Public UI</td><td>Part 18</td><td>Part 19</td></tr>
            <tr><td>Hardening</td><td>Part 19</td><td>Deployment</td></tr>
          </tbody>
        </table>

        <h3>1.3 The JWT_SECRET Gate</h3>
        <blockquote>
          <strong>No authentication code may be written until <code>JWT_SECRET</code> is
          confirmed present in the environment.</strong> Part 01 includes an env validation
          check that reads <code>process.env.JWT_SECRET</code> at startup. If it is missing,
          the application throws at boot — not silently at runtime. This prevents any
          insecure deployment.
        </blockquote>

        <h3>1.4 The Migration Gate</h3>
        <blockquote>
          <strong>No seed data, no application code that reads/writes the database, and no API
          routes that touch the database may be implemented until Part 02 (migrations) is
          complete and confirmed via the Settings panel.</strong> The Settings panel
          (<code>/backoffice/settings</code>) is the canonical way to run migrations —
          not a terminal command, not a script run manually. This enforces that the migration
          workflow is itself tested and working.
        </blockquote>

        <h3>1.5 File Naming Conventions</h3>
        <ul>
          <li>All application code is JavaScript (<strong>not TypeScript</strong>).</li>
          <li>API route files: <code>route.js</code> inside a named folder under <code>app/api/</code>.</li>
          <li>Service files: <code>camelCase.js</code> inside <code>lib/services/</code>.</li>
          <li>Lib utilities: <code>camelCase.js</code> inside <code>lib/</code>.</li>
          <li>Migration scripts: <code>NNN_description.sql</code> inside <code>scripts/</code> (zero-padded 3-digit prefix).</li>
          <li>Test files: <code>descriptive.test.js</code> inside <code>__tests__/unit/</code> or <code>__tests__/feature/</code>.</li>
          <li>React components: <code>PascalCase.jsx</code>.</li>
          <li>Next.js pages: <code>page.jsx</code>, layouts: <code>layout.jsx</code>.</li>
        </ul>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* 2. ENVIRONMENT SETUP                                       */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="env">
        <h2>2. Environment Setup</h2>
        <p>
          Before any implementation part begins, the following environment variables must be
          configured in Vercel project settings. The env var status board at
          <code>/backoffice/settings?tab=env</code> will confirm which are present.
        </p>

        <h3>2.1 Required Before Part 01</h3>
        <table>
          <thead><tr><th>Variable</th><th>Why needed now</th><th>Where to get it</th></tr></thead>
          <tbody>
            <tr>
              <td><code>JWT_SECRET</code></td>
              <td>Startup validation in <code>lib/env.js</code> will throw if absent. Must be set before the app boots.</td>
              <td>Generate: <code>openssl rand -base64 32</code> or any 32+ char random string.</td>
            </tr>
            <tr>
              <td><code>DATABASE_URL</code></td>
              <td>Neon connection string. Required by the settings panel DB status check.</td>
              <td>Neon dashboard → Project → Connection String. Format: <code>postgres://user:pass@host/db?sslmode=require</code></td>
            </tr>
          </tbody>
        </table>

        <h3>2.2 Required Before Part 05 (Auth)</h3>
        <table>
          <thead><tr><th>Variable</th><th>Default</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td><code>JWT_EXPIRY</code></td><td><code>86400</code></td><td>Token lifetime in seconds. 86400 = 24 hours.</td></tr>
            <tr><td><code>ADMIN_RESET_PASSPHRASE</code></td><td>—</td><td>Any secure string. Required for DB reset operation. Set before Part 14.</td></tr>
          </tbody>
        </table>

        <h3>2.3 Required Before Part 10 (Pusher)</h3>
        <table>
          <thead><tr><th>Variable</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td><code>PUSHER_APP_ID</code></td><td>From Pusher dashboard → App Keys.</td></tr>
            <tr><td><code>PUSHER_KEY</code></td><td>From Pusher dashboard.</td></tr>
            <tr><td><code>PUSHER_SECRET</code></td><td>From Pusher dashboard. Never expose to browser.</td></tr>
            <tr><td><code>PUSHER_CLUSTER</code></td><td>e.g. <code>eu</code>, <code>mt1</code>.</td></tr>
            <tr><td><code>NEXT_PUBLIC_PUSHER_KEY</code></td><td>Same value as <code>PUSHER_KEY</code>. Browser-exposed.</td></tr>
            <tr><td><code>NEXT_PUBLIC_PUSHER_CLUSTER</code></td><td>Same value as <code>PUSHER_CLUSTER</code>. Browser-exposed.</td></tr>
          </tbody>
        </table>

        <h3>2.4 Required Before Part 11 (Cron)</h3>
        <table>
          <thead><tr><th>Variable</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td><code>CRON_SECRET</code></td><td>Any secure random string. Sent as <code>x-cron-secret</code> header by Vercel Cron.</td></tr>
          </tbody>
        </table>

        <h3>2.5 Required Before Part 12 (SMTP)</h3>
        <table>
          <thead><tr><th>Variable</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td><code>SMTP_HOST</code></td><td>e.g. <code>smtp.resend.com</code></td></tr>
            <tr><td><code>SMTP_PORT</code></td><td>587 (STARTTLS) or 465 (SSL)</td></tr>
            <tr><td><code>SMTP_USER</code></td><td>SMTP username / API key username</td></tr>
            <tr><td><code>SMTP_PASS</code></td><td>SMTP password / API key</td></tr>
            <tr><td><code>SMTP_FROM</code></td><td>Sender address e.g. <code>noreply@auctioncloud.app</code></td></tr>
          </tbody>
        </table>

        <h3>2.6 Required Before Part 16 (Tests)</h3>
        <table>
          <thead><tr><th>Variable</th><th>Notes</th></tr></thead>
          <tbody>
            <tr><td><code>TEST_DATABASE_URL</code></td><td>Separate Neon database or schema for test isolation. Must NOT be the same as <code>DATABASE_URL</code>.</td></tr>
            <tr><td><code>NEXT_PUBLIC_APP_URL</code></td><td>e.g. <code>https://auctioncloud.app</code>. Used for email links in tests.</td></tr>
          </tbody>
        </table>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* 3. PARTS INDEX                                             */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-index">
        <h2>3. Implementation Parts Index</h2>
        <p>
          19 parts in strict dependency order. Status reflects current state.
          Each part card links to its detailed section below.
        </p>
        <div className="grid gap-3 mt-4">
          <PartCard id="part-01" part="Part 01" title="Project Scaffold & Config" status="ready"
            depends="none"
            outputs={['next.config.mjs', 'lib/env.js', 'lib/db.js', 'lib/constants.js', 'package.json']} />
          <PartCard id="part-02" part="Part 02" title="Database Migrations" status="ready"
            depends="Part 01"
            outputs={['scripts/001–005.sql', 'lib/migrations.js']} />
          <PartCard id="part-03" part="Part 03" title="Core Lib Layer" status="ready"
            depends="Part 02"
            outputs={['lib/response.js', 'lib/validate.js', 'lib/hash.js', 'lib/token.js', 'lib/errors.js']} />
          <PartCard id="part-04" part="Part 04" title="Service Layer" status="ready"
            depends="Part 03"
            outputs={['lib/services/userService.js', 'lib/services/auctionService.js', 'lib/services/bidService.js']} />
          <PartCard id="part-05" part="Part 05" title="Authentication" status="ready"
            depends="Part 03, Part 04"
            outputs={['lib/auth.js', 'lib/services/authService.js']} />
          <PartCard id="part-06" part="Part 06" title="Middleware & Guards" status="ready"
            depends="Part 05"
            outputs={['middleware.js', 'lib/withAuth.js', 'lib/withAdmin.js', 'lib/withCron.js']} />
          <PartCard id="part-07" part="Part 07" title="Auth API Routes" status="ready"
            depends="Part 05, Part 06"
            outputs={['app/api/auth/register/route.js', 'app/api/auth/login/route.js', 'app/api/auth/logout/route.js', 'app/api/auth/me/route.js']} />
          <PartCard id="part-08" part="Part 08" title="Auction API Routes" status="ready"
            depends="Part 06, Part 07"
            outputs={['app/api/auctions/route.js', 'app/api/auctions/[id]/route.js']} />
          <PartCard id="part-09" part="Part 09" title="Bid API Routes" status="ready"
            depends="Part 08"
            outputs={['app/api/auctions/[id]/bids/route.js', 'app/api/bids/[id]/route.js']} />
          <PartCard id="part-10" part="Part 10" title="Pusher Integration" status="ready"
            depends="Part 09"
            outputs={['lib/pusher.js', 'app/api/pusher/auth/route.js']} />
          <PartCard id="part-11" part="Part 11" title="Vercel Cron Job" status="ready"
            depends="Part 09, Part 10"
            outputs={['app/api/cron/auction-close/route.js', 'vercel.json']} />
          <PartCard id="part-12" part="Part 12" title="SMTP Mail System" status="ready"
            depends="Part 04"
            outputs={['lib/mail.js', 'lib/mailTemplates.js', 'lib/services/mailService.js']} />
          <PartCard id="part-13" part="Part 13" title="Backoffice Dashboard" status="ready"
            depends="Part 06, Part 08, Part 09"
            outputs={['app/backoffice/layout.jsx', 'app/backoffice/page.jsx', 'app/backoffice/users/page.jsx', 'app/backoffice/auctions/page.jsx']} />
          <PartCard id="part-14" part="Part 14" title="Backoffice Settings Panel" status="ready"
            depends="Part 13"
            outputs={['app/backoffice/settings/page.jsx', 'app/api/admin/env/route.js', 'app/api/admin/db/status/route.js', 'app/api/admin/db/migrate/route.js', 'app/api/admin/db/reset/route.js', 'app/api/admin/scripts/route.js', 'app/api/admin/scripts/run/route.js']} />
          <PartCard id="part-15" part="Part 15" title="Test Runner Panel" status="ready"
            depends="Part 14"
            outputs={['app/backoffice/tests/page.jsx', 'app/api/admin/tests/run/route.js']} />
          <PartCard id="part-16" part="Part 16" title="Unit Tests" status="pending"
            depends="Part 15"
            outputs={['__tests__/unit/auth.test.js', '__tests__/unit/token.test.js', '__tests__/unit/hash.test.js', '__tests__/unit/validate.test.js', '__tests__/unit/response.test.js', '__tests__/unit/auctionService.test.js', '__tests__/unit/bidService.test.js']} />
          <PartCard id="part-17" part="Part 17" title="Feature Tests" status="pending"
            depends="Part 16"
            outputs={['__tests__/feature/auth.test.js', '__tests__/feature/auctions.test.js', '__tests__/feature/bids.test.js', '__tests__/feature/cron.test.js', '__tests__/feature/mail.test.js']} />
          <PartCard id="part-18" part="Part 18" title="Public UI (Bidder)" status="pending"
            depends="Part 10, Part 12"
            outputs={['app/(auth)/login/page.jsx', 'app/(auth)/register/page.jsx', 'app/(dashboard)/layout.jsx', 'app/(dashboard)/auctions/page.jsx', 'app/(dashboard)/auctions/[id]/page.jsx', 'app/(dashboard)/profile/page.jsx']} />
          <PartCard id="part-19" part="Part 19" title="Final Hardening" status="pending"
            depends="All parts"
            outputs={['Security audit', 'Error boundary check', 'Rate limiting', 'Final env var audit']} />
          <PartCard id="part-20" part="Part 20" title="Bootstrap Setup Wizard" status="pending"
            depends="Part 03, Part 04, Part 05"
            outputs={['app/api/setup/*/route.js (×4)', 'lib/withSetupToken.js', 'app/page.jsx (SetupWizard modal)']} />
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 01                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-01">
        <h2>Part 01 — Project Scaffold &amp; Config</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: none</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: NFR-07, NFR-08, NFR-12</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            Files written — pending boot verification
          </span>
        </div>
        <p>
          Establish the base project configuration and the two foundational modules that every
          other part depends on: the environment validator (<code>lib/env.js</code>) and the
          database connection singleton (<code>lib/db.js</code>). No business logic. No routes.
        </p>
        <h3>Objective</h3>
        <p>
          By the end of Part 01, the app boots cleanly, throws a clear error if required env
          vars are missing, and exports a working Neon PostgreSQL client. The Neon integration
          is connected and <code>DATABASE_URL</code> is confirmed present.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P01-T01" action="EDIT" file="next.config.mjs"
            what="Ensure Next.js config is minimal and correct. No TypeScript. Set reactStrictMode: true. No unnecessary plugins."
            traces="NFR-08" />
          <Task id="P01-T02" action="CREATE" file="lib/env.js"
            what="Export a validateEnv() function that checks all required environment variables (JWT_SECRET, DATABASE_URL). If any are missing, throw a descriptive Error listing which vars are absent. Call validateEnv() at module load time so the app fails fast at boot, not at runtime. Also export individual env var accessors: getJwtSecret(), getDatabaseUrl(), etc."
            traces="NFR-07, NFR-13" />
          <Task id="P01-T03" action="CREATE" file="lib/db.js"
            what="Create a Neon database client singleton using @neondatabase/serverless. Import neon from '@neondatabase/serverless'. Export a default sql tagged template function. Use getDatabaseUrl() from lib/env.js to get the connection string. The connection must use SSL (sslmode=require is part of the DATABASE_URL). Do NOT create a connection pool — Neon serverless handles this."
            traces="NFR-01, NFR-04" />
          <Task id="P01-T04" action="CREATE" file="lib/constants.js"
            what="Export all application-wide constants: AUCTION_DURATION_SECONDS (300), TOKEN_COOKIE_NAME ('ac_token'), ROLES ({ USER: 'user', ADMIN: 'admin' }), AUCTION_STATUS ({ ACTIVE: 'ACTIVE', CLOSED: 'CLOSED', RESTARTING: 'RESTARTING' }), BID_STATUS ({ VALID: 'VALID', INVALID: 'INVALID', WINNER: 'WINNER' }), EMAIL_STATUS ({ PENDING: 'PENDING', SENT: 'SENT', FAILED: 'FAILED', RETRYING: 'RETRYING' })."
            traces="FR-20, FR-21" />
          <Task id="P01-T05" action="EDIT" file="package.json"
            what="Confirm dependencies include: @neondatabase/serverless, jsonwebtoken, bcryptjs, nodemailer, pusher, pusher-js, zod. DevDependencies: vitest, @vitest/coverage-v8. Do not add TypeScript, @types/*, or ts-related packages."
            traces="NFR-08" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 01 is complete when: <code>lib/env.js</code>, <code>lib/db.js</code>,
          and <code>lib/constants.js</code> exist; the app boots without errors when
          <code>JWT_SECRET</code> and <code>DATABASE_URL</code> are set; and the app
          throws a clear boot-time error when either is missing.
          <strong> Do not proceed to Part 02 until this is verified.</strong>
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 02                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-02">
        <h2>Part 02 — Database Migrations</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 01</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-30, FR-31, NFR-04</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            7 SQL files + lib/migrations.js written — pending Settings panel trigger
          </span>
        </div>
        <p>
          Write all SQL migration files and a migration runner library. The migrations are
          NOT run in this part — they are run via the Settings panel in Part 14. This part
          only produces the SQL files and the runner code.
        </p>
        <h3>Objective</h3>
        <p>
          By the end of Part 02, all 6 SQL migration files exist in <code>/scripts</code>,
          a <code>schema_migrations</code> tracking table creation is included in migration 001,
          and <code>lib/migrations.js</code> exports functions to list, check, and apply
          pending migrations.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P02-T01" action="CREATE" file="scripts/001_create_schema_migrations.sql"
            what="Create the schema_migrations tracking table: (id SERIAL PRIMARY KEY, filename VARCHAR(255) UNIQUE NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()). This must be the first migration so the runner can track all subsequent ones."
            traces="FR-30, FR-31" />
          <Task id="P02-T02" action="CREATE" file="scripts/002_create_users.sql"
            what="Create the users table exactly as specified in Phase 02 System Design section 4.2: id (UUID PK), email (VARCHAR 255 UNIQUE NOT NULL), password_hash (TEXT NOT NULL), name (VARCHAR 100 NOT NULL), role (VARCHAR 10 NOT NULL DEFAULT 'user' CHECK IN ('user','admin')), is_active (BOOLEAN NOT NULL DEFAULT true), created_at (TIMESTAMPTZ NOT NULL DEFAULT NOW()), updated_at (TIMESTAMPTZ NOT NULL DEFAULT NOW()). Include CREATE OR REPLACE FUNCTION and trigger for updated_at auto-update."
            traces="FR-01, FR-02" />
          <Task id="P02-T03" action="CREATE" file="scripts/003_create_auctions.sql"
            what="Create the auctions table as per System Design section 4.3: id (UUID PK), title (VARCHAR 255 NOT NULL), description (TEXT), starting_price (NUMERIC(12,2) NOT NULL), current_price (NUMERIC(12,2) NOT NULL), status (VARCHAR 16 NOT NULL DEFAULT 'ACTIVE' CHECK IN ('ACTIVE','CLOSED','RESTARTING')), winner_id (UUID FK users nullable), close_at (TIMESTAMPTZ NOT NULL), created_by (UUID FK users NOT NULL), created_at, updated_at. Include the updated_at trigger."
            traces="FR-06, FR-07, FR-20, FR-21" />
          <Task id="P02-T04" action="CREATE" file="scripts/004_create_bids.sql"
            what="Create the bids table as per System Design section 4.4: id (UUID PK), auction_id (UUID FK auctions NOT NULL), bidder_id (UUID FK users NOT NULL), amount (NUMERIC(12,2) NOT NULL), status (VARCHAR 10 NOT NULL DEFAULT 'VALID' CHECK IN ('VALID','INVALID','WINNER')), placed_at (TIMESTAMPTZ NOT NULL DEFAULT NOW()). No updated_at — bids are immutable."
            traces="FR-10, FR-11, FR-12" />
          <Task id="P02-T05" action="CREATE" file="scripts/005_create_email_log.sql"
            what="Create the email_log table as per System Design section 4.5: id (UUID PK), user_id (UUID FK users nullable), template (VARCHAR 50 NOT NULL), recipient (VARCHAR 255 NOT NULL), subject (VARCHAR 255 NOT NULL), status (VARCHAR 10 NOT NULL DEFAULT 'PENDING' CHECK IN ('PENDING','SENT','FAILED','RETRYING')), attempts (INTEGER NOT NULL DEFAULT 0), last_error (TEXT), sent_at (TIMESTAMPTZ), created_at. No updated_at."
            traces="FR-22, FR-23, FR-24" />
          <Task id="P02-T06" action="CREATE" file="scripts/006_create_admin_audit_log.sql"
            what="Create the admin_audit_log table as per System Design section 4.6: id (UUID PK), admin_id (UUID FK users nullable ON DELETE SET NULL), action (VARCHAR 64 NOT NULL CHECK IN ('MIGRATE','DB_RESET','RUN_SCRIPT','RUN_TESTS','ENV_CHECK')), detail (TEXT), outcome (VARCHAR 16 NOT NULL CHECK IN ('SUCCESS','FAILURE','PARTIAL')), error_message (TEXT), created_at (TIMESTAMPTZ NOT NULL DEFAULT NOW()). Create the two composite indexes: (admin_id, created_at DESC) and (action, created_at DESC)."
            traces="FR-37" />
          <Task id="P02-T07" action="CREATE" file="scripts/007_create_all_indexes.sql"
            what="Create all performance indexes listed in System Design section 4.7: users(email), auctions(status, close_at) composite, auctions(created_by), bids(auction_id, placed_at DESC) composite, bids(bidder_id), email_log(status). Use CREATE INDEX IF NOT EXISTS."
            traces="NFR-01, NFR-04" />
          <Task id="P02-T08" action="CREATE" file="lib/migrations.js"
            what="Export four functions: (1) listMigrations() — reads all .sql files from /scripts dir, sorted by filename. (2) getApplied() — queries schema_migrations table, returns array of applied filenames. (3) getPending() — returns listMigrations() minus getApplied(). (4) runMigrations() — for each pending file in order, reads the SQL, executes it within a BEGIN/COMMIT transaction, inserts a record into schema_migrations on success. Returns a results array: [{file, status:'applied'|'skipped', duration_ms, error?}]. On any error, rolls back that migration's transaction and stops — does not continue to next file."
            traces="FR-31, NFR-04" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 02 is complete when all 7 SQL files exist in <code>/scripts</code> and
          <code>lib/migrations.js</code> exports all four functions without errors.
          Migrations are NOT run here — they will be run via the Settings panel in Part 14.
          <strong> Do not run any migrations manually. Do not proceed to Part 03 until files are written and reviewed.</strong>
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 03                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-03">
        <h2>Part 03 — Core Lib Layer</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 01, Part 02</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: NFR-05, NFR-07, NFR-12</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            6 lib files written — pure functions, zero DB
          </span>
        </div>
        <p>
          Build all pure utility modules: response formatter, request validator, password
          hasher, JWT token manager, and error classes. These have zero database access —
          they are pure functions that services and route handlers will call.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P03-T01" action="CREATE" file="lib/response.js"
            what="Export success(data, message, statusCode=200) and error(message, code, statusCode, details=null) functions. Both return a plain JS object matching the standard envelope from System Design section 12: { success: bool, data, message, code, details, timestamp }. These are NOT NextResponse objects — they are plain objects that route handlers will pass to NextResponse.json()."
            traces="NFR-12" />
          <Task id="P03-T02" action="CREATE" file="lib/errors.js"
            what="Define and export all 13 application error code constants from System Design section 12: AUTH_MISSING, AUTH_INVALID, AUTH_EXPIRED, FORBIDDEN, NOT_FOUND, VALIDATION_FAILED, AUCTION_CLOSED, AUCTION_NOT_ACTIVE, BID_TOO_LOW, BID_SELF, DUPLICATE_EMAIL, SERVER_ERROR, CRON_UNAUTHORIZED. Each constant is a string matching its name. Also export a class AppError extends Error with fields: message, code (from above), statusCode, details."
            traces="NFR-05, NFR-12" />
          <Task id="P03-T03" action="CREATE" file="lib/validate.js"
            what="Export a validate(schema, data) function that takes a Zod schema and data object, calls schema.safeParse(data), and returns { ok: true, data } on success or { ok: false, errors: [{field, message}] } on failure — mapping Zod's ZodIssue array to a clean flat errors array. Also export all request Zod schemas defined in System Design section 13: registerSchema, loginSchema, createAuctionSchema, placeBidSchema, runTestsSchema."
            traces="NFR-05, NFR-12" />
          <Task id="P03-T04" action="CREATE" file="lib/hash.js"
            what="Export two functions using bcryptjs (NOT bcrypt): hashPassword(plaintext) — returns bcrypt hash with saltRounds=12. comparePassword(plaintext, hash) — returns boolean. Both are async."
            traces="NFR-07" />
          <Task id="P03-T05" action="CREATE" file="lib/token.js"
            what="Export three functions using jsonwebtoken: signToken(payload) — signs with JWT_SECRET, expiresIn from JWT_EXPIRY env (default '86400s'), returns token string. verifyToken(token) — verifies and returns decoded payload, throws AppError(AUTH_EXPIRED) or AppError(AUTH_INVALID) on failure. extractTokenFromRequest(req) — checks Authorization: Bearer header first, then TOKEN_COOKIE_NAME cookie, returns raw token string or null."
            traces="NFR-07, FR-04" />
          <Task id="P03-T06" action="CREATE" file="lib/paginate.js"
            what="Export parsePagination(searchParams) that reads page (default 1, min 1) and limit (default 20, min 1, max 100) from URL search params and returns { page, limit, offset }. Also export paginatedResponse(rows, total, page, limit) that returns the standard paginated data shape: { items: rows, pagination: { total, page, limit, totalPages, hasNext, hasPrev } }."
            traces="NFR-12" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 03 is complete when all 5 lib files exist and export the described functions.
          No database calls, no HTTP in this layer. Each file should be importable standalone.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 04                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-04">
        <h2>Part 04 — Service Layer</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 03</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-01–FR-21, NFR-04</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            4 service files written — all DB via sql tag, no raw strings
          </span>
        </div>
        <p>
          All database interactions live in service files. Route handlers call services — never
          query the database directly. Services use <code>lib/db.js</code> and throw
          <code>AppError</code> instances on failure.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P04-T01" action="CREATE" file="lib/services/userService.js"
            what="Export: createUser({email, passwordHash, name, role='user'}) — inserts into users, returns new user row (no password_hash in return). getUserByEmail(email) — returns full user row including password_hash (used by auth). getUserById(id) — returns user row excluding password_hash. updateUser(id, fields) — updates allowed fields. listUsers({ page, limit }) — returns paginated users list. canDeregister(userId) — returns { allowed: bool, reason: string|null }; checks (1) no active auction where created_by = userId AND status = 'ACTIVE' [throws FORBIDDEN if found — BR-03] and (2) no active bid where bidder_id = userId AND auction status = 'ACTIVE' AND bid.amount = auction.current_price [throws FORBIDDEN if found — BR-04]. deleteUser(userId) — soft-deletes by setting is_active=false after canDeregister() passes. Each function uses sql from lib/db.js. Throw AppError(DUPLICATE_EMAIL, 409) on unique constraint violation. Throw AppError(NOT_FOUND, 404) when getUserById returns no rows."
            traces="FR-01, FR-02, FR-03, FR-05, FR-06, BR-03, BR-04" />
          <Task id="P04-T02" action="CREATE" file="lib/services/auctionService.js"
            what="Export: createAuction({ title, description, starting_price, createdBy }) — inserts auction with status=ACTIVE, close_at=NOW()+5min, current_price=starting_price (snake_case matches DB column and createAuctionSchema field name). getAuctionById(id) — returns full auction row. listAuctions({ status, page, limit }) — returns paginated auctions, filterable by status. getActiveAuctionsToClose() — returns all auctions WHERE status='ACTIVE' AND close_at <= NOW() FOR UPDATE SKIP LOCKED. updateAuctionStatus(id, status, extra={}) — updates status and optional fields atomically. setAuctionWinner(id, winnerId) — updates winner_id, status='CLOSED', current_price to winning bid amount. restartAuction(id) — sets status='RESTARTING', then status='ACTIVE', close_at=NOW()+5min in one transaction."
            traces="FR-06, FR-07, FR-08, FR-09, FR-20, FR-21" />
          <Task id="P04-T03" action="CREATE" file="lib/services/bidService.js"
            what="Export: placeBid({ auctionId, bidderId, amount }) — within a SERIALIZABLE transaction: fetch auction FOR UPDATE, validate status=ACTIVE and close_at in future (throw AUCTION_CLOSED/AUCTION_NOT_ACTIVE), validate amount > current_price (throw BID_TOO_LOW), validate bidderId != auction.created_by (throw BID_SELF), insert bid with status=VALID, update auction current_price=amount. Returns new bid row. getBidsByAuction(auctionId, { page, limit }) — returns paginated bids ordered by placed_at DESC. getWinningBid(auctionId) — returns the bid with the highest amount and status=WINNER, or highest VALID bid if no WINNER yet."
            traces="FR-10, FR-11, FR-12, FR-13, FR-14, BR-01–BR-05" />
          <Task id="P04-T04" action="CREATE" file="lib/services/auditService.js"
            what="Export: logAdminAction({ adminId, action, detail, outcome, errorMessage=null }) — inserts into admin_audit_log. listAuditLog({ page, limit, action=null }) — returns paginated audit log, filterable by action type. Both use sql from lib/db.js."
            traces="FR-37" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 04 complete when all 4 service files exist. No HTTP logic here —
          services only speak SQL and return plain JS objects or throw AppError.
        </blockquote>
      </section>

      {/* ═══════════════════════════════════════��══════════════════ */}
      {/* PART 05                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-05">
        <h2>Part 05 — Authentication</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 03, Part 04</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-01–FR-05, NFR-07</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            authService.js written — register, login, getMe
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P05-T01" action="CREATE" file="lib/services/authService.js"
            what="Export: register({ email, password, name }) — validates input, hashes password with hashPassword(), calls createUser(). Returns user object (no password_hash). login({ email, password }) — calls getUserByEmail(), compares password with comparePassword(), throws AppError(AUTH_INVALID, 401) on mismatch, signs JWT with signToken({ sub: user.id, email: user.email, role: user.role, name: user.name }), returns { user, token }. getMe(userId) — calls getUserById()."
            traces="FR-01, FR-02, FR-03, FR-04, FR-05" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 05 complete when <code>lib/services/authService.js</code> exports all three
          functions. No route handlers yet — those are Part 07.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 06                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-06">
        <h2>Part 06 — Middleware &amp; Guards</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 05</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-04, FR-05, FR-25, NFR-07</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            withAuth, withAdmin, withCron + middleware.js written
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P06-T01" action="CREATE" file="lib/withAuth.js"
            what="Export a withAuth(handler) higher-order function. It wraps a Next.js route handler: extracts token via extractTokenFromRequest(), calls verifyToken(), attaches decoded payload to req.user, then calls handler(req, ctx). On error throws appropriate AppError. Returns NextResponse.json with proper status codes."
            traces="FR-04, NFR-07" />
          <Task id="P06-T02" action="CREATE" file="lib/withAdmin.js"
            what="Export withAdmin(handler) — calls withAuth first, then checks req.user.role === ROLES.ADMIN. If not admin, returns NextResponse.json with error(FORBIDDEN, 403). Otherwise calls handler(req, ctx)."
            traces="FR-25, FR-29" />
          <Task id="P06-T03" action="CREATE" file="lib/withCron.js"
            what="Export withCron(handler) — checks x-cron-secret header matches CRON_SECRET env var. If mismatch returns 401. Otherwise calls handler(req, ctx). Uses constant-time comparison to prevent timing attacks."
            traces="FR-19, NFR-07" />
          <Task id="P06-T04" action="CREATE" file="middleware.js"
            what="Next.js middleware. Guards three route groups: (1) Dashboard guard — /auctions, /profile, /bidding, /bids: redirect unauthenticated users to /login?from=pathname; (2) Backoffice guard — /backoffice/*: requires authenticated admin role, else redirect to /login; (3) API admin guard — /api/admin/*: same admin check, returns 401 JSON on failure; (4) Guest-only guard — /login, /register: redirect already-authenticated users to /auctions (user) or /backoffice (admin). config.matcher must include ALL four route groups: /auctions, /auctions/:path*, /profile, /profile/:path*, /bidding, /bidding/:path*, /bids, /bids/:path*, /backoffice/:path*, /api/admin/:path*, /login, /register. Logout: handled client-side via window.location.href = '/' after POST /api/auth/logout — hard redirect required to bust Next.js router cache."
            traces="FR-04, FR-05, FR-25" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 06 complete when all 4 files exist. Guards are pure functions testable
          without running an HTTP server.
        </blockquote>
      </section>

      {/* ═════��════════════════════════════════════════════════════ */}
      {/* PART 07                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-07">
        <h2>Part 07 — Auth API Routes</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 05, Part 06</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-01–FR-05</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            5 auth route files written — register, login, logout, me, deregister
          </span>
        </div>
        <p>
          These are the first HTTP-accessible routes. Each route handler is thin: validate
          input via <code>lib/validate.js</code>, call the service, return the response
          envelope from <code>lib/response.js</code>. All error handling via try/catch → AppError.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P07-T01" action="CREATE" file="app/api/auth/register/route.js"
            what="POST handler. Validates body with registerSchema. Calls authService.register(). Returns 201 with user object on success. Maps AppError to appropriate HTTP status."
            traces="FR-01, FR-02" />
          <Task id="P07-T02" action="CREATE" file="app/api/auth/login/route.js"
            what="POST handler. Validates body with loginSchema. Calls authService.login(). Sets TOKEN_COOKIE_NAME httpOnly cookie with the JWT token — MUST use: httpOnly: true, secure: true, sameSite: 'none', path: '/'. The sameSite: 'none' + secure: true combination is required for the app to function in iframe/preview environments (Vercel preview URLs, v0 preview). Returns 200 with { user, token } on success."
            traces="FR-03, FR-04" />
          <Task id="P07-T03" action="CREATE" file="app/api/auth/logout/route.js"
            what="POST handler. Clears TOKEN_COOKIE_NAME cookie by setting maxAge=0. CRITICAL: cookie attributes (httpOnly, secure, sameSite, path) must be IDENTICAL to the login route — browsers only delete a cookie when the clearing Set-Cookie header matches all attributes of the original. Use: httpOnly: true, secure: true, sameSite: 'none', path: '/', maxAge: 0. Returns 200 with success message."
            traces="FR-03, FR-04" />
          <Task id="P07-T04" action="CREATE" file="app/api/auth/me/route.js"
            what="GET handler. Wrapped with withAuth(). Calls authService.getMe(req.user.sub). Returns 200 with user object."
            traces="FR-03" />
          <Task id="P07-T05" action="CREATE" file="app/api/users/[id]/route.js"
            what="DELETE handler. withAuth(). Deregisters the authenticated user. Auth guard ensures req.user.sub === params.id (a user can only deregister themselves; admin can deregister any user via admin route). Calls userService.canDeregister(params.id) — if not allowed, maps the AppError reason to 403 with descriptive message. If allowed, calls userService.deleteUser(params.id). Returns 200. This is the canonical implementation of FR-05 and FR-06 (deregistration + active seller/bidder checks)."
            traces="FR-05, FR-06, BR-03, BR-04" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 07 complete when all 4 route files exist and can be called via HTTP.
          At this point, register → login → me → logout should all work end-to-end.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 08                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-08">
        <h2>Part 08 — Auction API Routes</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 06, Part 07</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-06–FR-09</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            2 route files written — list/create + get/update/delete
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P08-T01" action="CREATE" file="app/api/auctions/route.js"
            what="GET: public — list of auctions, supports ?status= and ?page= ?limit= query params. Uses parsePagination() and paginatedResponse(). POST: withAuth() protected (any registered user, NOT admin-only per FR-08) — creates auction, validates body with createAuctionSchema, calls auctionService.createAuction({ ...body, createdBy: req.user.sub }). Returns 201 with auction object."
            traces="FR-08, FR-09" />
          <Task id="P08-T02" action="CREATE" file="app/api/auctions/[id]/route.js"
            what="GET: public — returns single auction by id with current_price and winning bid. Returns 404 if not found. PATCH: withAuth() — update allowed only if req.user.sub === auction.created_by OR req.user.role === 'admin'. Update auction fields (title, description only). DELETE: withAuth() — allowed only if req.user.sub === auction.created_by OR admin, AND auction has no bids (throw AUCTION_NOT_ACTIVE if bids exist). Returns 204 on success."
            traces="FR-07, FR-08, FR-09" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 08 complete when both auction route files exist. List and single-auction
          endpoints are publicly accessible. Create/update/delete require admin JWT.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 09                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-09">
        <h2>Part 09 — Bid API Routes</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 08</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-10–FR-14, BR-01–BR-05</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            2 route files written + getBidById added to bidService
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P09-T01" action="CREATE" file="app/api/auctions/[id]/bids/route.js"
            what="GET: public (no auth required per System Design §6.4) — returns paginated bids for an auction ordered by placed_at DESC. POST: withAuth() — places a bid. Validates body with placeBidSchema. Calls bidService.placeBid({ auctionId: params.id, bidderId: req.user.sub, amount }). Returns 201 with bid object. All business rule violations from bidService propagate as AppError and are mapped to correct HTTP status."
            traces="FR-10, FR-11, FR-12, FR-13, BR-01–BR-05" />
          <Task id="P09-T02" action="CREATE" file="app/api/bids/[id]/route.js"
            what="GET: withAuth() — returns a single bid by id. Bidder can only view their own bids. Admin can view any bid."
            traces="FR-14" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 09 complete when both bid route files exist. The full bid placement flow
          (auth → validate → service → response) must work end-to-end.
        </blockquote>
      </section>

      {/* ═���════════════════════════════════════════════════════════ */}
      {/* PART 10                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-10">
        <h2>Part 10 — Pusher Integration</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="pending" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 09</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-15–FR-18, NFR-03</span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P10-T01" action="CREATE" file="lib/pusher.js"
            what="Export a server-side Pusher singleton using the pusher package. Initialise with PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER from env. Export trigger(channel, event, data) helper that calls pusher.trigger(). Export CHANNELS constant: { AUCTION: (id) => `private-auction-${id}`, GLOBAL: 'global-auction' } — the `private-` prefix is REQUIRED: it tells Pusher JS to route the subscription through the auth endpoint (/api/pusher/auth). Without it the client connects to a public channel that the server never triggers on. Export EVENTS constant: { BID_PLACED: 'bid:placed', AUCTION_CLOSED: 'auction:closed', AUCTION_RESTARTED: 'auction:restarted', AUCTION_UPDATED: 'auction:updated' }."
            traces="FR-15, FR-16, FR-17, FR-18" />
          <Task id="P10-T02" action="EDIT" file="lib/services/bidService.js"
            what="After a successful bid insertion in placeBid(), call trigger(CHANNELS.AUCTION(auctionId), EVENTS.BID_PLACED, { auctionId, bidId, bidderId, amount, newCurrentPrice: amount, placedAt }). Fire and forget — do not await if it fails, just log the error."
            traces="FR-16" />
          <Task id="P10-T03" action="CREATE" file="app/api/pusher/auth/route.js"
            what="POST handler. withAuth() protected. Reads socket_id and channel_name from URL-encoded body. Calls pusher.authorizeChannel(socketId, channel). Returns NextResponse.json(auth) — the RAW auth object with no envelope wrapper. CRITICAL: do NOT use jsonSuccess(auth) here — Pusher JS expects exactly { auth: '...' } at the top level; wrapping it in { success: true, data: { auth: '...' } } causes the client-side subscription to fail silently and the channel to never connect. Also use modern channelAuthorization config on the client (not deprecated authEndpoint)."
            traces="FR-15" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 10 complete when Pusher client is initialised, bid placement triggers real-time
          events, and the channel auth endpoint exists.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 11                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-11">
        <h2>Part 11 — Vercel Cron Job</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 09, Part 10</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-19–FR-21, BR-06</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            cron route + vercel.json written — mail TODOs stubbed for Part 12
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P11-T01" action="CREATE" file="app/api/cron/auction-close/route.js"
            what="GET handler. Wrapped with withCron(). Algorithm: (1) Call auctionService.getActiveAuctionsToClose() — returns all ACTIVE auctions with close_at <= NOW() using FOR UPDATE SKIP LOCKED. (2) For each auction: call bidService.getWinningBid(auction.id). (3a) If winning bid found: call auctionService.setAuctionWinner(), trigger EVENTS.AUCTION_CLOSED on CHANNELS.AUCTION(id), queue winner and loser emails via mailService. (3b) If no bids: call auctionService.restartAuction(), trigger EVENTS.AUCTION_RESTARTED. (4) Return summary: { processed: N, closed: X, restarted: Y }. Wrap entire logic in try/catch — cron errors are logged but must return 200 to prevent Vercel from retrying repeatedly."
            traces="FR-19, FR-20, FR-21, BR-06" />
          <Task id="P11-T02" action="CREATE" file="vercel.json"
            what="Configure Vercel Cron: { 'crons': [{ 'path': '/api/cron/auction-close', 'schedule': '* * * * *' }] }. This fires every 1 minute. The schedule must be every minute — NOT every 5 minutes — because auctions can close at any point within a 5-minute window. A 5-minute cron interval would cause up to 4 minutes of delay in closing auctions. The FOR UPDATE SKIP LOCKED pattern in auctionService ensures safe concurrent cron handling."
            traces="FR-12, FR-19, FR-20, FR-21" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 11 complete when the cron route exists, <code>vercel.json</code> is configured,
          and the auction close logic handles both the winner-found and no-bids (indefinite
          restart) cases.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 12                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-12">
        <h2>Part 12 — SMTP Mail System</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="pending" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 04</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-22–FR-24</span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P12-T01" action="CREATE" file="lib/mail.js"
            what="Export a nodemailer transporter singleton configured from SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS env vars. Export sendMail({ to, subject, html, text }) — calls transporter.sendMail(). Returns { messageId } on success. Throws on failure."
            traces="FR-22" />
          <Task id="P12-T02" action="UPDATE" file="lib/mailTemplates.js"
            what="Export five template functions — each returns { subject, html, text }: newAuction({ auctionTitle, sellerName, startingPrice, closeAt, auctionUrl }) — subject: 'New auction: {auctionTitle}' — sent to all active users on auction creation (FR-32). newBid({ auctionTitle, bidderName, bidAmount, bidCount, closeAt, auctionUrl }) — subject: 'New bid on: {auctionTitle}' — sent to creator + prior bidders on each bid (FR-33). auctionWinner({ auctionTitle, winnerName, winningAmount, auctionUrl }) — subject: 'You won: {auctionTitle}'. auctionLost({ auctionTitle, winnerAmount, auctionUrl }) — subject: 'You were outbid: {auctionTitle}'. auctionRestarted({ auctionTitle, newCloseAt, auctionUrl }) — subject: 'Auction extended: {auctionTitle}'. All templates use inline CSS, no external dependencies."
            traces="FR-22, FR-23, FR-24, FR-32, FR-33" />
          <Task id="P12-T03" action="UPDATE" file="lib/services/mailService.js"
            what="Export: queueAndSend({ userId, template, recipient, subject, html, text, _sendMailFn }) — inserts a PENDING row into email_log (template is NOT NULL — must be one of 'NEW_AUCTION', 'NEW_BID', 'WINNER', 'LOSER', 'RESTARTED'), then calls (_sendMailFn ?? defaultSendMail) in a try/catch: on success updates status=SENT, sent_at=NOW(); on failure updates status=FAILED, last_error=err.message, increments attempts. Public API: sendNewAuctionEmails(auction, sellerUser, allUsers[], _sendMailFn?) — filters out the seller, sends NEW_AUCTION template to all others (FR-32). sendNewBidEmails(auction, bidderUser, bidAmount, bidCount, usersToNotify[], _sendMailFn?) — filters out the current bidder, sends NEW_BID template to creator + prior bidders (FR-33). sendWinnerEmail(auction, winnerUser, winningAmount, _sendMailFn?), sendLostEmail(auction, loserUser, winnerAmount, _sendMailFn?), sendRestartedEmails(auction, users[], _sendMailFn?) — existing cron wrappers unchanged. All wrappers use Promise.allSettled() for multi-recipient sends."
            traces="FR-22, FR-23, FR-24, FR-32, FR-33" />
          <Task id="P12-T04" action="UPDATE" file="app/api/auctions/route.js"
            what="After createAuction() succeeds in the POST handler: fetch the seller user via getUserById(request.user.sub) and all active users via listUsers({ page: 1, limit: 1000 }) in parallel, then call await sendNewAuctionEmails(auction, sellerUser, allUsers). Entire email block wrapped in try/catch so a mail failure never blocks the 201 response. Traces: FR-32."
            traces="FR-32" />
          <Task id="P12-T05" action="UPDATE" file="app/api/auctions/[id]/bids/route.js"
            what="After placeBid() succeeds in the POST handler: fetch the auction via getAuctionById(id), the bidder via getUserById(request.user.sub), and all bids via getBidsByAuction() in parallel. Collect unique notifyIds = [auction.created_by, ...allBidderIds].filter(uid !== current bidder). Fetch each user, then call await sendNewBidEmails(auction, bidderUser, amount, bidCount, notifyUsers). Entire email block wrapped in try/catch. Traces: FR-33."
            traces="FR-33" />
          <Task id="P12-T06" action="UPDATE" file="app/api/admin/test-email/route.js"
            what="Add 'NEW_AUCTION' and 'NEW_BID' to the TEMPLATES allowlist. Add compiled branches for each: newAuction({ auctionTitle, sellerName: admin.name, startingPrice: 100, closeAt, auctionUrl }) and newBid({ auctionTitle, bidderName: admin.name, bidAmount: 250, bidCount: 7, closeAt, auctionUrl }). Traces: FR-29."
            traces="FR-29" />
          <Task id="P12-T07" action="UPDATE" file="app/backoffice/tests/page.jsx"
            what="Add 'NEW_AUCTION' and 'NEW_BID' options to the template dropdown select element. Update default emailState.template to 'NEW_AUCTION'. Traces: FR-29."
            traces="FR-29" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 12 complete when all 5 mail files are up to date. NEW_AUCTION fires on auction creation
          to all users; NEW_BID fires on each bid to creator and prior bidders. All templates testable
          via the backoffice test panel. Email log captures all five template keys.
        </blockquote>
      </section>

      {/* ════════════════════════════════════════════════════════════ */}
      {/* PART 14                                                      */}
      {/* ════════════════════════════════════════════════════════════ */}
      <section id="part-14">
        <h2>Part 14 — Client-Side Early Close Trigger</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="ready" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 08, Part 11</span>
        </div>
        <p>
          Implements FR-34. The cron fires every 60 seconds — worst case an expired auction waits
          59 seconds before it closes. This part eliminates that wait when at least one client is
          viewing the auction: the countdown component triggers a close immediately when it hits zero.
          The cron remains the guaranteed fallback for zero-user scenarios.
        </p>
        <div className="task-list">
          <Task id="P14-T01" action="CREATE" file="app/api/auctions/[id]/close/route.js"
            what="POST /api/auctions/:id/close — authenticated (withAuth). Race-safe: runs SELECT id FROM auctions WHERE id=$id AND status='ACTIVE' AND close_at <= NOW() FOR UPDATE SKIP LOCKED. If zero rows returned, runs a second non-locking SELECT to distinguish (a) not expired yet / already closed → 409 NOT_ELIGIBLE, from (b) eligible but lock held by another process → 409 ALREADY_PROCESSING. If lock acquired, runs the identical winner/restart logic as the cron: getWinningBid() → setAuctionWinner() or restartAuction(), then trigger() Pusher on both per-auction and global channels, then send emails via mailService. Returns 200 { result: 'closed'|'restarted' } to the winning caller. Traces: FR-34."
            traces="FR-34" />
          <Task id="P14-T02" action="UPDATE" file="app/(dashboard)/auctions/[id]/page.jsx"
            what="Add handleAuctionExpired = useCallback(async () => { setClientExpired(true); await fetch('/api/auctions/id/close', { method: 'POST' }).catch(() => {}); mutateAuctionRef.current(); mutateBidsRef.current() }, [id]). Pass as onExpire prop to Countdown. The 409 response from concurrent calls is silently ignored — the Pusher broadcast from the winning caller updates all UIs. Import useCallback from React. Traces: FR-34."
            traces="FR-34" />
          <Task id="P14-T03" action="UPDATE" file="components/Countdown (inline in page.jsx)"
            what="Countdown component already accepts onExpire prop (added in v1.7.1). Confirm firedRef.current guard ensures onExpire fires exactly once per mount to prevent duplicate close calls from the tick interval. Traces: FR-34."
            traces="FR-34" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 14 complete when: (1) POST /api/auctions/[id]/close exists and uses FOR UPDATE SKIP LOCKED;
          (2) concurrent calls from N clients return 409 for N-1 of them; (3) cron still closes auctions
          when zero clients are connected; (4) no duplicate Pusher events or emails on concurrent close attempts.
        </blockquote>
      </section>

      {/* ��═════════════════════════════════════════════════════════ */}
      {/* PART 13                                                    */}
      {/* ════════════��������════════════════════════════════════════════ */}
      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 22                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-22">
        <h2>Part 22 — Centralised In-App Notification System</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="ready" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 08, Part 11, Part 14, Part 16</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-41, FR-42, FR-43, FR-44</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            implemented
          </span>
        </div>
        <p>
          Implements a Facebook-style in-app notification centre that mirrors every email event as a
          persistent DB row delivered in real time via Pusher. A single <code>notificationService.js</code> module
          replaces all direct <code>mailService</code> imports in route handlers and cron — it is the sole
          dispatch point for both channels. The bell icon in the nav updates instantly via SWR +
          Pusher without polling.
        </p>
        <div className="task-list">
          <Task id="P22-T01" action="CREATE" file="scripts/010_notifications.sql"
            what="New notifications table: id (uuid PK), user_id (FK → users), type (CHECK enum), title, body, auction_id (nullable FK), meta (JSONB), is_read (bool default false), created_at. Three indexes for unread-count, feed listing, and auction lookup. Migration executed and applied."
            traces="FR-41" />
          <Task id="P22-T02" action="UPDATE" file="lib/constants.js"
            what="Added NOTIFICATION_TYPE enum (NEW_AUCTION, NEW_BID, AUCTION_WON, AUCTION_LOST, AUCTION_RESTARTED, AUCTION_ACTIVATED). Added CHANNELS.USER = (userId) =&gt; private-user-{'{userId}'}. Added EVENTS.NOTIFICATION_CREATED = 'notification:created'."
            traces="FR-41, FR-42" />
          <Task id="P22-T03" action="CREATE" file="lib/services/notificationService.js"
            what="Single dispatch module. createNotification() inserts a DB row then fires Pusher on CHANNELS.USER(userId) fire-and-forget. fanOut() fans to N users via Promise.allSettled. Six public notify* helpers each trigger both in-app and email (activation is in-app only). Read helpers: listNotifications, getUnreadCount, markOneRead, markAllRead."
            traces="FR-41, FR-42, FR-43, FR-44" />
          <Task id="P22-T04" action="CREATE" file="app/api/notifications/route.js"
            what="GET /api/notifications — withAuth, paginated via parsePagination. Returns { notifications, pagination, unreadCount }."
            traces="FR-42, FR-43" />
          <Task id="P22-T05" action="CREATE" file="app/api/notifications/read/route.js"
            what="POST /api/notifications/read — withAuth. Body { id } → markOneRead; { all: true } → markAllRead."
            traces="FR-43" />
          <Task id="P22-T06" action="UPDATE" file="app/api/auctions/route.js"
            what="Replaced sendNewAuctionEmails with notifyNewAuction."
            traces="FR-44" />
          <Task id="P22-T07" action="UPDATE" file="app/api/auctions/[id]/bids/route.js"
            what="Replaced sendNewBidEmails with notifyNewBid."
            traces="FR-44" />
          <Task id="P22-T08" action="UPDATE" file="app/api/cron/auction-close/route.js"
            what="Replaced all three mailService send functions with notifyAuctionClosed, notifyAuctionRestarted, notifyAuctionActivated."
            traces="FR-44" />
          <Task id="P22-T09" action="UPDATE" file="app/api/admin/cron/run/route.js"
            what="Same migration as P22-T08 for the admin manual cron trigger."
            traces="FR-44" />
          <Task id="P22-T10" action="UPDATE" file="app/api/auctions/[id]/close/route.js"
            what="Replaced mailService imports with notifyAuctionClosed and notifyAuctionRestarted."
            traces="FR-44" />
          <Task id="P22-T11" action="CREATE" file="components/NotificationBell.jsx"
            what="Bell icon + unread badge. SWR fetches /api/notifications?limit=5. Pusher subscribes private-user-{'{userId}'} and prepends new notifications via mutate. Marks all read on dropdown open. Closes on outside click."
            traces="FR-42, FR-43" />
          <Task id="P22-T12" action="UPDATE" file="app/(dashboard)/layout.jsx"
            what="Import and render NotificationBell in nav right side. Add Notifications nav link to /notifications."
            traces="FR-42" />
          <Task id="P22-T13" action="CREATE" file="app/(dashboard)/notifications/page.jsx"
            what="Full paginated notification centre. Type icons, read/unread state, mark single read, mark all read, pagination, empty state, loading skeleton. Each notification with auction_id links to the auction page."
            traces="FR-42, FR-43" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 22 complete when: (1) notifications table exists; (2) placing a bid creates in-app rows and fires
          Pusher so the bell badge increments in real time; (3) win/loss/restart produce correct in-app types;
          (4) bell dropdown shows 5 most recent and marks all read on open; (5) /notifications page shows full
          paginated history; (6) no direct mailService imports remain in any route handler or cron.
        </blockquote>
      </section>

      <section id="part-13">
        <h2>Part 13 — Backoffice Dashboard</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 06, Part 08, Part 09</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-25, FR-26</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            layout + dashboard + users + auctions + admin API written
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P13-T01" action="CREATE" file="app/backoffice/layout.jsx"
            what="Admin layout with dark sidebar navigation. Sidebar links: Dashboard, Users, Auctions, Settings, Tests. Shows current admin user name from JWT. Logout button calls POST /api/auth/logout. Entire layout is protected by middleware (from Part 06) — no client-side auth check needed here."
            traces="FR-25" />
          <Task id="P13-T02" action="CREATE" file="app/backoffice/page.jsx"
            what="Overview dashboard. Shows 4 stat cards: Total Users, Active Auctions, Total Bids (today), Emails Sent (today). Fetches from separate admin stat API endpoints. Shows a recent activity feed of last 10 bids and last 5 admin audit log entries."
            traces="FR-26" />
          <Task id="P13-T03" action="CREATE" file="app/backoffice/users/page.jsx"
            what="Paginated users table. Columns: Name, Email, Role, Status (active/inactive), Joined date, Actions (view, toggle active). Calls GET /api/admin/users with pagination. Each row shows user details. Role badge styled differently for admin vs user."
            traces="FR-26" />
          <Task id="P13-T04" action="CREATE" file="app/backoffice/auctions/page.jsx"
            what="Paginated auctions table. Columns: Title, Status badge, Current Price, Bids count, Close At, Created By, Actions (view bids, close manually). Filter by status dropdown. Calls GET /api/auctions with admin token. Status badge: ACTIVE (green), CLOSED (grey), RESTARTING (amber)."
            traces="FR-26" />
          <Task id="P13-T05" action="CREATE" file="app/api/admin/users/route.js"
            what="GET: withAdmin() — returns paginated users list. Uses userService.listUsers(). PATCH /:id: withAdmin() — toggles is_active field."
            traces="FR-26" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 13 complete when the backoffice layout, dashboard overview, users page,
          and auctions page all render correctly for an authenticated admin user.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 14                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-14">
        <h2>Part 14 — Backoffice Settings Panel</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="pending" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 13</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-28–FR-33, FR-37, NFR-13, NFR-14</span>
        </div>
        <p>
          This is where migrations are run for the first time. The settings panel must be
          fully functional before migrations are executed — and migrations ARE run in this
          part via the UI, not manually.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P14-T01" action="CREATE" file="app/api/admin/env/route.js"
            what="GET: withAdmin(). Reads the REQUIRED_ENV_VARS list (hardcoded array of all 17 vars from Phase 02 section 16). For each var, returns { key, set: Boolean(process.env[key]) }. Groups by category. Never returns values. Traces: FR-29, NFR-13."
            traces="FR-29, NFR-13" />
          <Task id="P14-T02" action="CREATE" file="app/api/admin/db/status/route.js"
            what="GET: withAdmin(). Calls migrations.listMigrations() and migrations.getApplied(). Also queries information_schema.tables for each known table's existence, and SELECT COUNT(*) for row counts. Returns combined migration status and table status. Traces: FR-30."
            traces="FR-30" />
          <Task id="P14-T03" action="CREATE" file="app/api/admin/db/migrate/route.js"
            what="POST: withAdmin(). Calls migrations.runMigrations(). Calls auditService.logAdminAction({ adminId: req.user.sub, action: 'MIGRATE', detail: `${N} migrations run`, outcome: 'SUCCESS'|'FAILURE' }). Returns results array. Traces: FR-31, FR-37."
            traces="FR-31, FR-37" />
          <Task id="P14-T04" action="CREATE" file="app/api/admin/db/reset/route.js"
            what="POST: withAdmin(). Reads body.passphrase, compares to ADMIN_RESET_PASSPHRASE env var using constant-time comparison (crypto.timingSafeEqual). If mismatch: return 403. If match: DROP all app tables in reverse dependency order within a transaction, then call migrations.runMigrations() to re-apply all. Logs to audit log. Returns { dropped_tables, migrations_applied }. Traces: FR-32, NFR-14, FR-37."
            traces="FR-32, NFR-14, FR-37" />
          <Task id="P14-T05" action="CREATE" file="app/api/admin/scripts/route.js"
            what="GET: withAdmin(). Reads /scripts directory, returns array of { file, type: 'sql'|'js' } objects. Only lists files directly in /scripts — no subdirectories. Traces: FR-33."
            traces="FR-33" />
          <Task id="P14-T06" action="CREATE" file="app/api/admin/scripts/run/route.js"
            what="POST: withAdmin(). Reads body.file. Validates file is in the allow-list from GET /api/admin/scripts (prevents path traversal). If .sql: reads file and executes against database. If .js: spawns `node scripts/{file}` as child process, captures stdout/stderr, exit code. Logs to audit log. Returns { file, stdout, stderr, exit_code, duration_ms }. Traces: FR-33, FR-37."
            traces="FR-33, FR-37" />
          <Task id="P14-T07" action="CREATE" file="app/api/admin/audit-log/route.js"
            what="GET: withAdmin(). Returns paginated audit log via auditService.listAuditLog(). Supports ?action= filter and pagination params."
            traces="FR-37" />
          <Task id="P14-T08" action="CREATE" file="app/backoffice/settings/page.jsx"
            what="4-tab Settings panel as specified in System Design section 17. Tab 1 (Environment): fetches /api/admin/env, renders grouped variable status board. Tab 2 (Database): fetches /api/admin/db/status, renders migration table + table stats + Run Migrations button + Reset Database danger button with 'RESET CONFIRMED' modal. Tab 3 (Scripts): dropdown of scripts from /api/admin/scripts, Run Script button, live output terminal pane. Tab 4 (Audit Log): paginated table from /api/admin/audit-log. Tab state managed via URL search param ?tab=."
            traces="FR-28–FR-33, FR-37" />
        </div>
        <h3>Stop Condition &amp; Migration Execution</h3>
        <blockquote>
          Part 14 is complete when the Settings panel renders, all tabs work, and
          <strong> the admin successfully runs migrations via the UI</strong> (Tab 2 →
          Run Migrations button). After running, all 7 migration files should show as
          &quot;Applied&quot; in the migration status table. Only then may Part 15 begin.
          This is the <strong>Migration Gate</strong> — the first and only time migrations
          are run.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 15                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-15">
        <h2>Part 15 — Test Runner Panel</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="pending" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 14</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-34–FR-36, NFR-15</span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P15-T01" action="CREATE" file="app/api/admin/tests/run/route.js"
            what="POST: withAdmin(). Validate body: suite ('unit'|'feature'|'all'), mode ('sandbox'|'live'). Singleton mutex check — return 503 if already running. Spawn vitest as child process with --reporter=json flag. For sandbox: override DATABASE_URL env var with TEST_DATABASE_URL. For live: scan test files for @test-mode: read-only annotation, exclude non-annotated files. Collect stdout, parse JSON output. Return results in standard envelope. Log to audit log. Clear mutex on completion."
            traces="FR-34, FR-35, FR-36, NFR-15" />
          <Task id="P15-T02" action="CREATE" file="app/backoffice/tests/page.jsx"
            what="Test runner UI as specified in System Design section 18. Suite radio group, mode toggle (Sandbox default), Run button, live results pane with per-file collapsible rows showing pass/fail per test, summary bar, re-run button. Show warning badge when Live mode is selected."
            traces="FR-34, FR-35, FR-36" />
          <Task id="P15-T03" action="CREATE" file="vitest.config.js"
            what="Configure Vitest: testEnvironment: 'node', include: ['__tests__/**/*.test.js'], coverage: { provider: 'v8', reporter: ['text','json','html'] }. Also set up globalSetup and teardown hooks for database test fixture management."
            traces="FR-35, NFR-15" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 15 complete when the test runner API exists, Vitest is configured,
          and the UI panel renders. Tests don't need to pass yet — tests are written
          in Parts 16 and 17.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 16                                                    */}
      {/* ══════���═══════════════════════════════════════════════════ */}
      <section id="part-16">
        <h2>Part 16 — Unit Tests</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 15</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-27, FR-35, NFR-06</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            7 unit test files written — all mocked, no DB
          </span>
        </div>
        <p>
          Unit tests cover pure functions in the lib layer. No database. No HTTP.
          Services are mocked. All unit test files run in under 5 seconds total.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P16-T01" action="CREATE" file="__tests__/unit/auth.test.js"
            what="Tests for lib/services/authService.js with mocked userService and hash/token libs: register() creates user and returns user without password_hash, register() with duplicate email throws AppError(DUPLICATE_EMAIL), login() with wrong password throws AppError(AUTH_INVALID), login() with correct password returns { user, token }, getMe() returns correct user shape."
            traces="FR-01, FR-02, FR-03, FR-05" />
          <Task id="P16-T03" action="CREATE" file="__tests__/unit/token.test.js"
            what="Tests for lib/token.js: signToken returns a string, verifyToken returns correct payload, verifyToken throws AUTH_EXPIRED on expired token, verifyToken throws AUTH_INVALID on tampered token, extractTokenFromRequest reads from Bearer header, extractTokenFromRequest reads from cookie."
            traces="FR-04, NFR-07" />
          <Task id="P16-T04" action="CREATE" file="__tests__/unit/hash.test.js"
            what="Tests for lib/hash.js: hashPassword returns a string different from input, comparePassword returns true for correct password, comparePassword returns false for wrong password."
            traces="NFR-07" />
          <Task id="P16-T05" action="CREATE" file="__tests__/unit/validate.test.js"
            what="Tests for lib/validate.js: validate(registerSchema, valid data) returns ok:true. validate(registerSchema, invalid email) returns ok:false with field error. validate(loginSchema, missing password) returns ok:false. validate(placeBidSchema, negative amount) returns ok:false. validate(createAuctionSchema, { title, description, starting_price: 100 }) returns ok:true — note field name is starting_price (snake_case, matches DB column). validate(createAuctionSchema, { title, description, starting_price: -10 }) returns ok:false with errors[].field === 'starting_price'."
            traces="NFR-05" />
          <Task id="P16-T06" action="CREATE" file="__tests__/unit/response.test.js"
            what="Tests for lib/response.js: success() returns correct shape with success:true, error() returns correct shape with success:false and correct code."
            traces="NFR-12" />
          <Task id="P16-T07" action="CREATE" file="__tests__/unit/auctionService.test.js"
            what="Tests for auction business logic with mocked db: restartAuction sets correct close_at window (5 minutes), getActiveAuctionsToClose returns only auctions where close_at <= NOW(). Mock sql using vi.mock('../../lib/db.js')."
            traces="FR-20, FR-21" />
          <Task id="P16-T08" action="CREATE" file="__tests__/unit/bidService.test.js"
            what="Tests for bid business logic with mocked db and mocked pusher: placeBid throws BID_TOO_LOW when amount <= current_price, placeBid throws BID_SELF when bidder is auction creator, placeBid throws AUCTION_CLOSED when auction status is CLOSED."
            traces="FR-11, BR-01, BR-02, BR-05" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 16 complete when all unit tests pass in Sandbox mode via the test
          runner panel. Coverage target: 80%+ on lib/ files.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 17                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-17">
        <h2>Part 17 — Feature Tests</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 16</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-27, NFR-06, FR-34</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            5 feature test files + helpers written — all sandbox, @test-mode annotated
          </span>
        </div>
        <p>
          Feature tests run against the test database (Sandbox mode). They test the full
          HTTP request/response cycle by calling Next.js route handlers directly via
          <code>fetch</code> or by importing and invoking route functions.
        </p>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P17-T01" action="CREATE" file="__tests__/feature/auth.test.js"
            what="// @test-mode: read-only — FALSE (this test writes). Annotate with @test-mode: write. Tests: POST /api/auth/register creates user and returns 201, POST /api/auth/login returns token in cookie, POST /api/auth/login with wrong password returns 401, GET /api/auth/me with valid token returns user, POST /api/auth/logout clears cookie."
            traces="FR-01, FR-02, FR-03, FR-04, FR-05" />
          <Task id="P17-T02" action="CREATE" file="__tests__/feature/auctions.test.js"
            what="// @test-mode: write. Tests: POST /api/auctions as admin creates auction (201), GET /api/auctions returns paginated list, GET /api/auctions?status=ACTIVE returns only active, GET /api/auctions/:id returns single auction, GET /api/auctions/:id returns 404 for unknown id."
            traces="FR-06, FR-07, FR-08, FR-09" />
          <Task id="P17-T03" action="CREATE" file="__tests__/feature/bids.test.js"
            what="// @test-mode: write. Tests: POST /api/auctions/:id/bids places bid and returns 201, POST bid lower than current price returns 422 (BID_TOO_LOW), POST bid by auction creator returns 422 (BID_SELF), POST bid on closed auction returns 422 (AUCTION_CLOSED), GET /api/auctions/:id/bids returns paginated bids."
            traces="FR-10, FR-11, FR-12, FR-13, FR-14, BR-01–BR-05" />
          <Task id="P17-T04" action="CREATE" file="__tests__/feature/cron.test.js"
            what="// @test-mode: write. Tests: GET /api/cron/auction-close without cron secret returns 401, GET with correct secret processes expired auctions — auction with bids gets CLOSED status + winner set, auction without bids gets RESTARTED + new close_at is 5 min in future."
            traces="FR-19, FR-20, FR-21, BR-06" />
          <Task id="P17-T05" action="CREATE" file="__tests__/feature/mail.test.js"
            what="// @test-mode: write. Tests for mailService using dependency injection — DO NOT use vi.mock() or vi.spyOn() for sendMail: ESM Module Namespace Object properties are non-writable and cannot be replaced after module evaluation, so spying silently fails and the real sendMail is called (which throws in test environment with no SMTP). Instead: const mockSendMail = vi.fn().mockResolvedValue({ messageId: 'mock' }); then pass it as the last argument to each service call: sendWinnerEmail(auction, winner, 500, mockSendMail), sendLostEmail(auction, loser, 500, mockSendMail), sendRestartedEmails(auction, [u1, u2], mockSendMail). Assertions: expect(mockSendMail).toHaveBeenCalledTimes(1), call.to === winner.email, call.subject contains 'won'/'outbid'/'restarted'. Also assert email_log row status: getLatestEmailLog(email) returns { status: 'SENT', template: 'WINNER'/'LOSER'/'RESTARTED' } on success, { status: 'FAILED' } when mockSendMail rejects."
            traces="FR-22, FR-23, FR-24" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 17 complete when all feature tests pass in Sandbox mode via the test
          runner panel. All feature tests must use the test database.
        </blockquote>
      </section>

      {/* ═════════════��════════════════════��═══════════════════════ */}
      {/* PART 18                                                    */}
      {/* ════════���═════════════════════════════════════════════════ */}
      <section id="part-18">
        <h2>Part 18 — Public UI (Bidder)</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 10, Part 12</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-01–FR-18</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            6 pages written — login, register, layout, auctions, detail, profile
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P18-T01" action="CREATE" file="app/(auth)/login/page.jsx"
            what="Guest-guarded login page. Email + password fields. POST /api/auth/login. On success redirect to /auctions. Show validation errors inline. If already authenticated, middleware redirects to /auctions."
            traces="FR-03, FR-04" />
          <Task id="P18-T02" action="CREATE" file="app/(auth)/register/page.jsx"
            what="Guest-guarded registration page. Name + email + password + confirm password. POST /api/auth/register. On success auto-login (POST /api/auth/login) then redirect to /auctions."
            traces="FR-01, FR-02" />
          <Task id="P18-T03" action="CREATE" file="app/(dashboard)/layout.jsx"
            what="Auth-guarded dashboard layout with top navigation bar: logo, nav links (Auctions, Profile), user name display, logout button. Logout handler: POST /api/auth/logout then window.location.href = '/' — must use a hard navigation (NOT router.push) so Next.js router cache is cleared and the middleware re-evaluates the now-absent cookie. router.push() keeps the protected page in the client cache, making the user appear still logged in. The dashboard route group is protected by middleware — no client-side auth check needed."
            traces="FR-04, FR-05" />
          <Task id="P18-T04" action="CREATE" file="app/(dashboard)/auctions/page.jsx"
            what="Auctions list page (authenticated view). Fetches GET /api/auctions?status=ACTIVE via SWR. API response shape: { data: [...], pagination: { page, limit, total, totalPages } } — the auction array is at data.data, pagination is at data.pagination (NOT data.data.rows). Each auction card shows title, current price (live via SWR), time remaining countdown, bid count, and a 'Place Bid' link. Also shows a 'List New Item' button that opens a create auction form modal — POST /api/auctions."
            traces="FR-08, FR-09, FR-10, FR-11" />
          <Task id="P18-T05" action="CREATE" file="app/(dashboard)/auctions/[id]/page.jsx"
            what="Auction detail page. Shows auction info, current price updated in real time via Pusher, time remaining countdown, bid history table (paginated). Bids API response shape: { data: [...], pagination: {...} } — flat, not nested (bid array is at bidsData.data, not bidsData.data.rows). Authenticated users see a bid placement form. On bid submit: POST /api/auctions/:id/bids. Subscribe to channel `private-auction-${id}` using channelAuthorization: { endpoint: '/api/pusher/auth', transport: 'ajax' } (modern Pusher JS v8+ API — do NOT use deprecated authEndpoint). Handle events: bid:placed — update current price and refetch bids; auction:closed — show winner banner; auction:restarted — reset countdown."
            traces="FR-10, FR-11, FR-13, FR-14, FR-15, FR-16, FR-17, FR-18" />
          <Task id="P18-T06" action="CREATE" file="app/(dashboard)/profile/page.jsx"
            what="User profile page. Shows name, email, role, join date. List of user's active auctions (as seller). List of user's active bids (as bidder). Deregister Account button — calls DELETE /api/users/:id. Shows inline error if deregistration is denied (403 with reason: active seller or active bidder)."
            traces="FR-05, FR-06, BR-03, BR-04" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 18 complete when a user can register, login, view auctions, place a bid,
          and see real-time updates — all without a page refresh.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 19                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-19">
        <h2>Part 19 — Final Hardening</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="inprogress" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: All parts</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: NFR-07, NFR-08, NFR-09, NFR-10</span>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            rateLimit + security headers + sanitize + RATE_LIMITED error code written
          </span>
        </div>
        <h3>Tasks</h3>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-1 mb-4">
          <Task id="P19-T01" action="CREATE" file="lib/rateLimit.js"
            what="Implement a simple in-memory rate limiter using a Map keyed by IP address. Export rateLimit({ windowMs, max }) higher-order function. Apply to auth endpoints (5 requests per 15 min per IP) and bid endpoint (30 per minute per user)."
            traces="NFR-07, NFR-08" />
          <Task id="P19-T02" action="EDIT" file="middleware.js"
            what="Add security headers to all responses: X-Content-Type-Options: nosniff, X-Frame-Options: DENY, X-XSS-Protection: 1; mode=block, Referrer-Policy: strict-origin-when-cross-origin."
            traces="NFR-07" />
          <Task id="P19-T03" action="CREATE" file="lib/sanitize.js"
            what="Export sanitizeString(str) — trims whitespace and strips HTML tags using a simple regex. Apply to all user-supplied text inputs (name, auction title, description) in service layer before database insertion."
            traces="NFR-07" />
          <Task id="P19-T04" action="EDIT" file="lib/* + app/api/**"
            what="Add JSDoc comments to every exported function across all lib files (env, db, constants, response, errors, validate, hash, token, paginate, pusher, mail, mailTemplates, sanitize, rateLimit, migrations), all service files (userService, auctionService, bidService, auditService, authService, mailService), and every API route handler. Each JSDoc block must include: @description, @param with type and description for each parameter, @returns with type and description, and @throws for any AppError that can be thrown. NFR-09 requires 100% public API JSDoc coverage."
            traces="NFR-09" />
          <Task id="P19-T05" action="EDIT" file="app/docs/implementation/page.jsx"
            what="Update all part status pills to 'ready' or 'complete' as parts are finished. This page is the live progress tracker."
            traces="—" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 19 complete when rate limiting is applied, security headers are set,
          all tests still pass, and the env var status board shows all 17 vars as Set.
          The system is now ready for deployment.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 20 — Bootstrap Setup Wizard                           */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-20">
        <h2>Part 20 — Bootstrap Setup Wizard</h2>
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <StatusPill status="pending" />
          <span className="text-xs font-mono text-[var(--muted-foreground)]">depends on: Part 03, Part 04, Part 05</span>
          <span className="text-xs font-mono text-[var(--muted-foreground)]">traces: FR-38</span>
        </div>
        <p>
          Solves the first-deploy chicken-and-egg problem: no admin exists yet, so the
          Settings panel is unreachable, yet migrations must run before any admin can be
          created. A 3-step modal on the landing page resolves this without external tooling.
        </p>
        <div className="task-list">
          <Task id="P20-T01" action="CREATE" file="app/api/setup/status/route.js"
            what="GET endpoint (public, no auth). Checks whether schema_migrations table exists AND at least one admin user row exists. Returns { needed: true } if either is false, { needed: false } once fully set up. Both conditions must be true to return needed:false."
            traces="FR-38" />
          <Task id="P20-T02" action="CREATE" file="app/api/setup/verify-secret/route.js"
            what="POST endpoint (public, rate-limited: 3 attempts per 15 min per IP). Accepts { secret } in body. Uses crypto.timingSafeEqual to compare against process.env.JWT_SECRET. On match: signs a setup JWT { sub: 'setup', purpose: 'bootstrap' } with 15-minute TTL and returns it. On mismatch: returns 401 SETUP_UNAUTHORIZED. Guards: returns 409 SETUP_ALREADY_COMPLETE if setup is already done."
            traces="FR-38" />
          <Task id="P20-T03" action="CREATE" file="app/api/setup/migrate/route.js"
            what="POST endpoint gated by x-setup-token header (verified as a setup JWT with purpose=bootstrap). Calls runMigrations() from lib/migrations.js and returns per-file results. Guards: returns 409 SETUP_ALREADY_COMPLETE if schema_migrations already exists with all files applied."
            traces="FR-38" />
          <Task id="P20-T04" action="CREATE" file="app/api/setup/create-admin/route.js"
            what="POST endpoint gated by x-setup-token header. Accepts { name, email, password }. Validates with registerSchema. Creates user with role='admin' via userService.createUser(). Signs a full JWT and sets it as httpOnly cookie (same logic as login route). Returns { redirectTo: '/backoffice' }. Guards: returns 409 SETUP_ALREADY_COMPLETE if an admin already exists."
            traces="FR-38" />
          <Task id="P20-T05" action="CREATE" file="lib/withSetupToken.js"
            what="HOF middleware similar to withAuth but verifies the x-setup-token header as a JWT with { sub: 'setup', purpose: 'bootstrap' }. On invalid/expired token returns 401 SETUP_TOKEN_INVALID. Used by P20-T03 and P20-T04."
            traces="FR-38" />
          <Task id="P20-T06" action="EDIT" file="app/page.jsx"
            what="On mount, call GET /api/setup/status. If needed:true, render the SetupWizard modal as a full-screen overlay above all other content. The modal cannot be closed until setup completes. Three sequential steps: (1) JWT Secret form → verify-secret → store setup token in state, (2) Migration runner showing per-file progress from /api/setup/migrate, (3) Create admin form → /api/setup/create-admin → on success cookie is set and window.location = '/backoffice'."
            traces="FR-38" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 20 complete when: (a) a fresh deploy with an empty database shows the setup wizard
          automatically, (b) completing all 3 steps creates the admin user and redirects to
          /backoffice, (c) on subsequent page loads GET /api/setup/status returns needed:false
          and the wizard does not appear.
        </blockquote>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* PART 21 — Image Upload & Scheduled Start                  */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="part-21">
        <h2>Part 21 — Auction Image Upload &amp; Scheduled Start</h2>
        <p>Implements FR-39 (item image via Vercel Blob) and FR-40 (scheduled auction start via cron activation).</p>
        <div className="space-y-3 mt-4">
          <Task id="P21-T01" action="CREATE" file="scripts/009_auction_image_and_scheduled_start.sql"
            what="Add image_url TEXT and scheduled_start_at TIMESTAMPTZ nullable columns to auctions. Extend the status check constraint to include 'SCHEDULED'. Add index on (status, scheduled_start_at) for efficient cron queries."
            traces="FR-39, FR-40" />
          <Task id="P21-T02" action="CREATE" file="app/api/auctions/upload-image/route.js"
            what="POST, auth-protected. Accepts multipart/form-data with a single 'image' field. Validates type (JPEG/PNG/WebP/GIF) and size (max 5 MB). Uploads to Vercel Blob (public) via @vercel/blob put(). Returns { data: { url } }."
            traces="FR-39" />
          <Task id="P21-T03" action="UPDATE" file="lib/constants.js"
            what="Add SCHEDULED to AUCTION_STATUS. Add AUCTION_ACTIVATED to EVENTS."
            traces="FR-40" />
          <Task id="P21-T04" action="UPDATE" file="lib/validate.js"
            what="Extend createAuctionSchema with optional image_url (URL string) and optional scheduled_start_at (ISO 8601 datetime, must be at least 1 minute in the future)."
            traces="FR-39, FR-40" />
          <Task id="P21-T05" action="UPDATE" file="lib/services/auctionService.js"
            what="Update createAuction() to accept imageUrl and scheduledStartAt. If scheduledStartAt is in the future, set status=SCHEDULED and close_at=null; otherwise status=ACTIVE with the normal 5-min window. Add activateScheduledAuctions() which uses FOR UPDATE SKIP LOCKED to atomically activate all SCHEDULED auctions whose scheduled_start_at has passed."
            traces="FR-39, FR-40" />
          <Task id="P21-T06" action="UPDATE" file="app/api/auctions/route.js"
            what="Pass image_url and scheduled_start_at from validated body to createAuction()."
            traces="FR-39, FR-40" />
          <Task id="P21-T07" action="UPDATE" file="app/api/cron/auction-close/route.js"
            what="Import activateScheduledAuctions. Before the existing close/restart block, run activateScheduledAuctions() and broadcast auction:activated on CHANNELS.GLOBAL for each activated auction. Include activated count in the summary response."
            traces="FR-40" />
          <Task id="P21-T08" action="UPDATE" file="app/(dashboard)/auctions/new/page.jsx"
            what="Full-page creation form (replaces the inline modal). Add: (1) image upload widget — click-to-upload with local preview and upload-to-blob progress; (2) start time selector — 'Start now' vs 'Schedule' card toggle; if scheduled, show datetime-local input. On submit, POST /api/auctions with image_url and scheduled_start_at."
            traces="FR-39, FR-40" />
          <Task id="P21-T09" action="UPDATE" file="app/(dashboard)/auctions/page.jsx"
            what="Add SCHEDULED to STATUS_BADGE map (blue badge). Show image thumbnail in each table row. Replace inline modal 'List item' button with a Link to /auctions/new. Add 'Scheduled' option to both status filter dropdowns."
            traces="FR-39, FR-40" />
          <Task id="P21-T10" action="UPDATE" file="app/(dashboard)/auctions/[id]/page.jsx"
            what="Display auction image at the top of the info card (16:9 aspect, object-cover). Show a scheduled start time block when status=SCHEDULED. Add blue badge style for SCHEDULED status. Hide TIME REMAINING when clientExpired or status=CLOSED."
            traces="FR-39, FR-40" />
        </div>
        <h3>Stop Condition</h3>
        <blockquote>
          Part 21 complete when: (a) creating an auction with an image shows the image on the detail and listing pages;
          (b) scheduling an auction for the future creates it as SCHEDULED with no close_at;
          (c) the cron activates it within 1 minute of the scheduled time;
          (d) the listing page shows a &quot;Scheduled&quot; badge and a thumbnail for items with images.
        </blockquote>
      </section>

      {/* ════════════════════════════════════════���═════════════════ */}
      {/* 4. CODING CONVENTIONS                                      */}
      {/* ══════════════════���═══════════════════════════════════════ */}
      <section id="conventions">
        <h2>4. Coding Conventions</h2>

        <h3>4.1 Module Exports</h3>
        <ul>
          <li>Use named exports only — no default exports from lib files or service files.</li>
          <li>Default exports only for React components and Next.js page/layout files.</li>
        </ul>

        <h3>4.2 Async / Error Handling</h3>
        <ul>
          <li>All async functions use <code>async/await</code> — no raw Promises or callbacks.</li>
          <li>Every route handler wraps its body in <code>try / catch</code>. The catch block checks <code>err instanceof AppError</code> — if yes, use <code>err.statusCode</code> and <code>err.code</code>. Otherwise default to 500 SERVER_ERROR.</li>
          <li>Never <code>console.error</code> sensitive data (passwords, tokens, SQL params).</li>
        </ul>

        <h3>4.3 Database Queries</h3>
        <ul>
          <li>All queries use Neon&apos;s sql tagged template — never string interpolation.</li>
          <li>Parameterised queries only: <code>{`sql\`SELECT * FROM users WHERE id = \${userId}\``}</code></li>
          <li>Transactions: <code>await sql\`BEGIN\`</code> → operations → <code>await sql\`COMMIT\`</code> with <code>await sql\`ROLLBACK\`</code> in the catch block.</li>
        </ul>

        <h3>4.4 Response Shape</h3>
        <p>
          Every API response — success or failure — uses the standard envelope from
          <code>lib/response.js</code>. Never return raw data directly from a route handler.
        </p>

        <h3>4.5 JSDoc Comments</h3>
        <p>
          Every exported function must have a JSDoc block: <code>@param</code> for each
          parameter (name + type + description), <code>@returns</code> with type and
          description, <code>@throws</code> for any AppError that can be thrown.
          Non-technical description in the first line, technical detail in the body.
        </p>
      </section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* 5. IMPLEMENTATION RULES                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section id="rules">
        <h2>5. Implementation Rules</h2>
        <table>
          <thead><tr><th>#</th><th>Rule</th><th>Rationale</th></tr></thead>
          <tbody>
            <tr><td>R-01</td><td>Never write TypeScript. All files end in <code>.js</code> or <code>.jsx</code>.</td><td>Project requirement.</td></tr>
            <tr><td>R-02</td><td>Never write to the database before Part 02 migrations are written.</td><td>Schema must exist first.</td></tr>
            <tr><td>R-03</td><td>Never run migrations manually via terminal. Use the Settings panel UI.</td><td>Validates the migration workflow itself.</td></tr>
            <tr><td>R-04</td><td>Never expose <code>JWT_SECRET</code>, <code>SMTP_PASS</code>, <code>DATABASE_URL</code>, or <code>PUSHER_SECRET</code> to the browser bundle.</td><td>Security — NFR-07, NFR-13.</td></tr>
            <tr><td>R-05</td><td>Never write raw SQL strings with interpolated user input. Always use parameterised queries.</td><td>Prevents SQL injection — NFR-07.</td></tr>
            <tr><td>R-06</td><td>Never implement mock authentication. All auth is real JWT with <code>JWT_SECRET</code>.</td><td>Production readiness.</td></tr>
            <tr><td>R-07</td><td>Every route handler must return a response in the standard envelope.</td><td>Consistency — NFR-12.</td></tr>
            <tr><td>R-08</td><td>All business rule violations (BID_TOO_LOW, BID_SELF, etc.) must surface as AppError — never as silent failures.</td><td>Correctness — BR-01–BR-10.</td></tr>
            <tr><td>R-09</td><td>The cron job must never throw an unhandled exception. Catch all errors and return 200 with an error summary.</td><td>Prevents Vercel Cron retry storms.</td></tr>
            <tr><td>R-10</td><td>Add JSDoc to every exported function. Non-technical first line, technical details in the body.</td><td>FR-28 — documentation for all stakeholders.</td></tr>
          </tbody>
        </table>

        <blockquote>
          <strong>Next Step:</strong> Part 01 is marked <span className="text-emerald-400 font-mono text-sm">ready</span>.
          Begin implementation by reading the Part 01 section above in full, then
          implement only the tasks listed. Return here to mark it complete before
          proceeding to Part 02.
        </blockquote>
      </section>

    </article>
  )
}
