'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import NotificationBell from '../../components/NotificationBell.jsx'

/**
 * Dashboard layout — auth-guarded by middleware.
 * Renders a sticky top nav with logo, nav links, user name, and logout.
 * Fetches the current user from GET /api/auth/me on mount.
 *
 * @param {{ children: React.ReactNode }} props
 * @component
 */
export default function DashboardLayout({ children }) {
  const pathname = usePathname()
  const [user, setUser] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d?.data && setUser(d.data))
      .catch(() => null)
  }, [])

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    // Hard redirect so the browser clears the Next.js router cache and
    // middleware re-evaluates with no cookie, landing on the home page.
    window.location.href = '/'
  }

  const navLinks = [
    { href: '/auctions',       label: 'Auctions'       },
    { href: '/my-listings',    label: 'My Listings'    },
    { href: '/notifications',  label: 'Notifications'  },
    { href: '/profile',        label: 'Profile'        },
  ]

  function isActive(href) {
    return pathname === href || pathname.startsWith(href + '/')
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top nav */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between">

            {/* Logo — links to home page */}
            <Link href="/" className="font-mono font-bold text-lg text-foreground">
              Auction<span className="text-[var(--brand)]">Cloud</span>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden sm:flex items-center gap-1" aria-label="Main navigation">
              {navLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    isActive(href)
                      ? 'bg-[var(--brand-glow)] text-[var(--brand)]'
                      : 'text-[var(--muted-foreground)] hover:text-foreground hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>

            {/* Right side */}
            <div className="flex items-center gap-2">
              {user && (
                <span className="hidden sm:block text-sm text-[var(--muted-foreground)] font-mono">
                  {user.name}
                </span>
              )}
              {/* In-app notification bell — only rendered once we have the user id */}
              {user?.id && <NotificationBell userId={user.id} />}
              <button
                onClick={handleLogout}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground hover:border-[var(--muted-foreground)] transition"
              >
                Sign out
              </button>
              {/* Mobile hamburger */}
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Toggle navigation menu"
                className="sm:hidden p-1.5 rounded-md text-[var(--muted-foreground)] hover:text-foreground"
              >
                <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  {menuOpen
                    ? <path fillRule="evenodd" clipRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
                    : <path fillRule="evenodd" clipRule="evenodd" d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" />
                  }
                </svg>
              </button>
            </div>
          </div>

          {/* Mobile menu */}
          {menuOpen && (
            <nav className="sm:hidden border-t border-[var(--border)] py-2 space-y-1" aria-label="Mobile navigation">
              {navLinks.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className={`block px-3 py-2 rounded-md text-sm font-medium ${
                    isActive(href)
                      ? 'bg-[var(--brand-glow)] text-[var(--brand)]'
                      : 'text-[var(--muted-foreground)] hover:text-foreground'
                  }`}
                >
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1">
        {children}
      </main>
    </div>
  )
}
