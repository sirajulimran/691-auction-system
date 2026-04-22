'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import { DEBUG_MODE } from '../../lib/debugMode.js'

/**
 * Backoffice admin layout.
 *
 * Renders a persistent dark sidebar with navigation links and a
 * top header showing the current admin user name decoded from the
 * JWT cookie. Logout clears the cookie via POST /api/auth/logout.
 *
 * The route is already protected by middleware (Part 06) — no
 * client-side auth check is necessary here.
 *
 * @param {object} props
 * @param {React.ReactNode} props.children - Page content.
 */
export default function BackofficeLayout({ children }) {
  const pathname  = usePathname()
  const [adminName, setAdminName] = useState('Admin')
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.ok ? r.json() : null)
      .then((body) => { if (body?.data?.name) setAdminName(body.data.name) })
      .catch(() => {})
  }, [])

  async function handleLogout() {
    setLoggingOut(true)
    await fetch('/api/auth/logout', { method: 'POST' })
    // Hard redirect so the browser clears the Next.js router cache and
    // middleware re-evaluates with no cookie, landing on the home page.
    window.location.href = '/'
  }

  const navLinks = [
    { href: '/backoffice',          label: 'Overview',  icon: HomeIcon,   debugOnly: false },
    { href: '/backoffice/users',    label: 'Users',     icon: UsersIcon,  debugOnly: false },
    { href: '/backoffice/auctions', label: 'Auctions',  icon: HammerIcon, debugOnly: false },
    { href: '/backoffice/settings', label: 'Settings',  icon: GearIcon,   debugOnly: true  },
    { href: '/backoffice/tests',    label: 'Tests',     icon: FlaskIcon,  debugOnly: true  },
  ].filter((link) => !link.debugOnly || DEBUG_MODE)

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground font-sans">
      {/* ── Sidebar ────────────────────────────────────────────── */}
      <aside className="w-56 shrink-0 flex flex-col bg-[var(--sidebar)] border-r border-[var(--sidebar-border)]">
        {/* Logo */}
        <div className="h-14 flex items-center gap-2.5 px-5 border-b border-[var(--sidebar-border)]">
          <span className="w-6 h-6 rounded bg-[var(--brand)] flex items-center justify-center shrink-0">
            <HammerIcon size={13} className="text-black" />
          </span>
          <Link href="/" className="font-semibold text-sm tracking-tight text-foreground hover:text-[var(--brand)] transition-colors">
            AuctionCloud
          </Link>
          <span className="ml-auto text-[10px] font-mono text-[var(--muted-foreground)] bg-[var(--accent)] px-1.5 py-0.5 rounded">
            admin
          </span>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 flex flex-col gap-0.5">
          {navLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/backoffice' && pathname.startsWith(href))
            return (
              <Link
                key={href}
                href={href}
                className={[
                  'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors',
                  active
                    ? 'bg-[var(--brand-glow)] text-[var(--brand)] font-medium border border-[var(--brand)]/20'
                    : 'text-[var(--muted-foreground)] hover:bg-[var(--sidebar-accent)] hover:text-foreground',
                ].join(' ')}
              >
                <Icon size={15} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="px-3 py-4 border-t border-[var(--sidebar-border)]">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-md bg-[var(--accent)]">
            <div className="w-6 h-6 rounded-full bg-[var(--brand)] flex items-center justify-center text-[10px] font-bold text-black shrink-0">
              {adminName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-foreground truncate">{adminName}</p>
              <p className="text-[10px] text-[var(--muted-foreground)]">Administrator</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="mt-2 w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-xs text-[var(--muted-foreground)] hover:bg-[var(--sidebar-accent)] hover:text-foreground transition-colors disabled:opacity-50"
          >
            <LogoutIcon size={13} />
            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>
        </div>
      </aside>

      {/* ── Main content ───────────────────────────────────────── */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-14 shrink-0 flex items-center justify-between px-6 border-b border-border bg-background">
          <Breadcrumb pathname={pathname} />
          <div className="flex items-center gap-3">
            {DEBUG_MODE && (
              <>
                <Link
                  href="/docs"
                  className="text-xs text-[var(--muted-foreground)] hover:text-foreground transition-colors"
                >
                  Docs
                </Link>
                <div className="w-px h-4 bg-border" />
              </>
            )}
            <span className="text-xs font-mono text-[var(--muted-foreground)]">v1.0.0</span>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

/* ── Breadcrumb ────────────────────────────────────────────────── */
function Breadcrumb({ pathname }) {
  const segments = pathname.replace('/backoffice', '').split('/').filter(Boolean)
  return (
    <nav className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
      <Link href="/backoffice" className="hover:text-foreground transition-colors">Backoffice</Link>
      {segments.map((seg, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <span className="text-border">/</span>
          <span className={i === segments.length - 1 ? 'text-foreground font-medium capitalize' : 'capitalize hover:text-foreground'}>
            {seg}
          </span>
        </span>
      ))}
    </nav>
  )
}

/* ── Inline SVG icons (no external dependency) ─────────────────── */
function HomeIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M2 6.5L8 2l6 4.5V14H10v-3H6v3H2V6.5z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
    </svg>
  )
}
function UsersIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
      <circle cx="6" cy="5" r="2.5" stroke="currentColor" strokeWidth="1.25" />
      <path d="M1 13c0-2.5 2-4 5-4s5 1.5 5 4" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M11 7c1.5 0 3 1 3 3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="11.5" cy="4.5" r="2" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  )
}
function HammerIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M9.5 2.5L13.5 6.5L7 13L3 9L9.5 2.5Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" />
      <path d="M6 4L4 2" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M2 12L4 14" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  )
}
function GearIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
      <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.25" />
      <path d="M8 2v1M8 13v1M2 8h1M13 8h1M3.5 3.5l.7.7M11.8 11.8l.7.7M3.5 12.5l.7-.7M11.8 4.2l.7-.7" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  )
}
function FlaskIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M6 2h4M6 2v5L3 13h10L10 7V2" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 10h6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  )
}
function LogoutIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" className={className}>
      <path d="M6 2H3a1 1 0 00-1 1v10a1 1 0 001 1h3" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M10 11l3-3-3-3M13 8H6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
