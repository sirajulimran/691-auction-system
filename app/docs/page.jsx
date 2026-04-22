import Link from 'next/link'

/**
 * DocsIndexPage — Landing page for the /docs portal.
 *
 * Displays a high-level overview of all documentation phases for the
 * AuctionCloud Auction System (AS). Each card links to the relevant
 * doc section. Phases will be unlocked incrementally as the project
 * progresses through the SDLC.
 */

const phases = [
  {
    id: '01',
    title: 'System Requirements Gathering & Analysis',
    slug: 'requirements',
    status: 'complete',
    description:
      'Functional and non-functional requirements, actor identification, use-case analysis, constraints, and acceptance criteria derived from the AS protocol specification.',
  },
  {
    id: '02',
    title: 'System Design',
    slug: 'design',
    status: 'wip',
    description:
      'Architecture diagrams, database schema (ERD), API surface design, real-time event topology (Pusher), and job-scheduling strategy (Vercel Cron).',
  },
  {
    id: '03',
    title: 'Implementation Plan',
    slug: 'implementation',
    status: 'wip',
    description:
      '19-part implementation blueprint — project scaffold, database migrations, lib layer, services, auth, middleware, all API routes, Pusher, Cron, SMTP, backoffice, settings panel, test runner, unit & feature tests, public UI, and final hardening.',
  },
  {
    id: '04',
    title: 'Database & Migrations',
    slug: 'database',
    status: 'upcoming',
    description:
      'Neon PostgreSQL schema, migration strategy, ACID transactions, indexing, and data integrity rules for the auction lifecycle.',
  },
  {
    id: '05',
    title: 'Testing Strategy',
    slug: 'testing',
    status: 'upcoming',
    description:
      'Unit testing and feature/integration testing plan, test coverage targets, and backoffice QA dashboard approach.',
  },
  {
    id: '06',
    title: 'Deployment & Operations',
    slug: 'deployment',
    status: 'upcoming',
    description:
      'Vercel deployment pipeline, environment variable management, cron job configuration, monitoring, and rollback strategy.',
  },
]

const statusConfig = {
  complete:  { label: 'Approved',     className: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' },
  wip:       { label: 'In Review',    className: 'bg-amber-500/10 text-amber-400 border border-amber-500/30' },
  upcoming:  { label: 'Upcoming',     className: 'bg-[var(--surface)] text-[var(--muted-foreground)] border border-[var(--border)]' },
}

export default function DocsIndexPage() {
  return (
    <div>
      {/* ── Page header ── */}
      <div className="mb-10 border-b border-[var(--border)] pb-8">
        <p className="text-xs font-mono text-[var(--brand)] uppercase tracking-widest mb-3">
          AuctionCloud AS · Documentation Portal
        </p>
        <h1 className="text-3xl font-bold text-foreground tracking-tight mb-3 text-balance">
          System Documentation
        </h1>
        <p className="text-[var(--muted-foreground)] text-base leading-relaxed max-w-2xl">
          Internal technical and non-technical documentation for the cloud-based Auction System (AS).
          This portal is structured following the Software Development Life Cycle (SDLC) —
          from requirements through to deployment.
        </p>
      </div>

      {/* ── Phase cards ── */}
      <div className="grid gap-4">
        {phases.map((phase) => {
          const status = statusConfig[phase.status]
          const isClickable = phase.status !== 'upcoming'

          const CardWrapper = isClickable ? Link : 'div'
          const wrapperProps = isClickable ? { href: `/docs/${phase.slug}` } : {}

          return (
            <CardWrapper
              key={phase.id}
              {...wrapperProps}
              className={[
                'group flex items-start gap-5 p-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] transition-all duration-150',
                isClickable
                  ? 'hover:border-[var(--brand)]/40 hover:bg-[var(--surface-hover)] cursor-pointer'
                  : 'opacity-60 cursor-not-allowed',
              ].join(' ')}
            >
              {/* Phase number */}
              <span className="shrink-0 font-mono text-xs text-[var(--muted-foreground)] bg-[var(--accent)] border border-[var(--border)] rounded px-2 py-1 mt-0.5">
                {phase.id}
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 flex-wrap mb-1.5">
                  <h2 className="text-sm font-semibold text-foreground group-hover:text-[var(--brand)] transition-colors">
                    {phase.title}
                  </h2>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${status.className}`}>
                    {status.label}
                  </span>
                </div>
                <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
                  {phase.description}
                </p>
              </div>

              {isClickable && (
                <span className="shrink-0 text-[var(--muted-foreground)] group-hover:text-[var(--brand)] transition-colors mt-0.5">
                  →
                </span>
              )}
            </CardWrapper>
          )
        })}
      </div>

      {/* ── Tech stack badge row ── */}
      <div className="mt-10 pt-6 border-t border-[var(--border)]">
        <p className="text-xs text-[var(--muted-foreground)] mb-3 font-mono uppercase tracking-wider">Tech Stack</p>
        <div className="flex flex-wrap gap-2">
          {[
            'Next.js 15 (JS)',
            'Neon PostgreSQL',
            'Pusher (WebSocket)',
            'Vercel Cron',
            'JWT Auth',
            'REST API',
            'SMTP Mail',
            'Unit + Feature Tests',
          ].map((tech) => (
            <span
              key={tech}
              className="text-xs font-mono px-3 py-1 rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)]"
            >
              {tech}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
