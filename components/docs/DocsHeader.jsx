'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/**
 * DocsHeader — Top navigation bar for the /docs portal.
 *
 * Renders a breadcrumb trail derived from the current pathname, a
 * link back to the main application root, and a version badge.
 *
 * @component
 */

/** Maps path segments to human-readable labels. */
const segmentLabels = {
  docs: 'Docs',
  requirements: 'Requirements',
  design: 'System Design',
  implementation: 'Implementation',
  database: 'Database & Migrations',
  testing: 'Testing Strategy',
  deployment: 'Deployment & Ops',
  api: 'REST API Contract',
  events: 'WebSocket Events',
  auth: 'Auth & JWT',
  errors: 'Error Codes',
}

export default function DocsHeader() {
  const pathname = usePathname()

  // Build breadcrumb segments from the pathname
  const segments = pathname.split('/').filter(Boolean)

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between h-14 px-6 border-b border-[var(--border)] bg-[var(--background)]/90 backdrop-blur-sm shrink-0">
      {/* ── Breadcrumb ── */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs font-mono text-[var(--muted-foreground)]">
        <Link href="/" className="hover:text-foreground transition-colors">
          Home
        </Link>
        {segments.map((seg, i) => {
          const href = '/' + segments.slice(0, i + 1).join('/')
          const isLast = i === segments.length - 1
          const label = segmentLabels[seg] ?? seg

          return (
            <span key={href} className="flex items-center gap-1.5">
              <span className="text-[var(--border)]">/</span>
              {isLast ? (
                <span className="text-[var(--brand)]">{label}</span>
              ) : (
                <Link href={href} className="hover:text-foreground transition-colors">
                  {label}
                </Link>
              )}
            </span>
          )
        })}
      </nav>

      {/* ── Right side actions ── */}
      <div className="flex items-center gap-3">
        <span className="hidden sm:inline text-[10px] font-mono text-[var(--muted-foreground)] border border-[var(--border)] rounded px-2 py-0.5 bg-[var(--surface)]">
          SDLC Phase 01
        </span>
        <Link
          href="/"
          className="text-xs text-[var(--muted-foreground)] hover:text-foreground transition-colors"
        >
          ← Back to App
        </Link>
      </div>
    </header>
  )
}
