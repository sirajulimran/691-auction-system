'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

/**
 * DocsSidebar — Persistent left navigation for the /docs portal.
 *
 * Renders a grouped list of documentation sections. Highlights the
 * currently active route. Upcoming sections are rendered as disabled
 * non-links with a visual indicator.
 *
 * @component
 */

const navGroups = [
  {
    label: 'Getting Started',
    items: [
      { label: 'Overview', href: '/docs', exact: true },
    ],
  },
  {
    label: 'SDLC Phases',
    items: [
      { label: '01 · Requirements', href: '/docs/requirements', status: 'complete' },
      { label: '02 · System Design', href: '/docs/design' },
      { label: '03 · Implementation', href: '/docs/implementation' },
      { label: '04 · Database & Migrations', href: '/docs/database', status: 'upcoming' },
      { label: '05 · Testing Strategy', href: '/docs/testing', status: 'upcoming' },
      { label: '06 · Deployment & Ops', href: '/docs/deployment', status: 'upcoming' },
    ],
  },
  {
    label: 'Reference',
    items: [
      { label: 'REST API Contract', href: '/docs/api', status: 'upcoming' },
      { label: 'WebSocket Events', href: '/docs/events', status: 'upcoming' },
      { label: 'Auth & JWT Guide', href: '/docs/auth', status: 'upcoming' },
      { label: 'Error Codes', href: '/docs/errors', status: 'upcoming' },
    ],
  },
]

export default function DocsSidebar() {
  const pathname = usePathname()

  /**
   * Determines if a nav item is the currently active route.
   * @param {string}  href  - The nav item's href.
   * @param {boolean} exact - Whether to match exactly or prefix.
   * @returns {boolean}
   */
  const isActive = (href, exact = false) => {
    if (exact) return pathname === href
    return pathname === href || pathname.startsWith(href + '/')
  }

  return (
    <aside
      className="hidden md:flex flex-col shrink-0 w-[240px] border-r border-[var(--border)] bg-[var(--surface)] min-h-screen sticky top-0 h-screen overflow-y-auto"
      aria-label="Documentation navigation"
    >
      {/* Logo / Brand */}
      <div className="flex items-center gap-2.5 px-5 h-14 border-b border-[var(--border)] shrink-0">
        <div className="w-6 h-6 rounded bg-[var(--brand)] flex items-center justify-center">
          <span className="text-[10px] font-black text-[var(--background)] font-mono">AC</span>
        </div>
        <div>
          <p className="text-xs font-semibold text-foreground leading-none">AuctionCloud</p>
          <p className="text-[10px] text-[var(--muted-foreground)] leading-none mt-0.5 font-mono">AS · Docs</p>
        </div>
      </div>

      {/* Nav groups */}
      <nav className="flex-1 py-4 px-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {/* Group label */}
            <p className="text-[10px] font-semibold text-[var(--muted-foreground)] uppercase tracking-widest px-2 mb-1.5 font-mono">
              {group.label}
            </p>

            {/* Items */}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = isActive(item.href, item.exact)
                const upcoming = item.status === 'upcoming'

                if (upcoming) {
                  return (
                    <li key={item.href}>
                      <span className="flex items-center justify-between px-2 py-1.5 rounded text-xs text-[var(--muted-foreground)] opacity-45 cursor-not-allowed select-none">
                        <span>{item.label}</span>
                        <span className="text-[9px] font-mono border border-[var(--border)] rounded px-1 py-0.5 text-[var(--muted-foreground)]">
                          soon
                        </span>
                      </span>
                    </li>
                  )
                }

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={[
                        'flex items-center px-2 py-1.5 rounded text-xs transition-colors duration-100',
                        active
                          ? 'bg-[var(--brand-glow)] text-[var(--brand)] font-medium border border-[var(--brand)]/20'
                          : 'text-[var(--muted-foreground)] hover:text-foreground hover:bg-[var(--surface-hover)]',
                      ].join(' ')}
                      aria-current={active ? 'page' : undefined}
                    >
                      {item.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-[var(--border)] shrink-0">
        <p className="text-[10px] text-[var(--muted-foreground)] font-mono">
          v0.3.0 · Phase 03 of 06
        </p>
      </div>
    </aside>
  )
}
