'use client'

import Link from 'next/link'
import { useState, useEffect, useCallback } from 'react'
import { DEBUG_MODE } from '../lib/debugMode.js'

/* ─────────────────────────────────────────────────────────────────────────── */
/* SetupWizard — Bootstrap modal shown when DB is uninitialised (FR-38)        */
/* Three sequential steps: Verify JWT Secret → Run Migrations → Create Admin   */
/* Cannot be dismissed. Disappears permanently once setup is complete.          */
/* ─────────────────────────────────────────────────────────────────────────── */

function StepIndicator({ current }) {
  const steps = ['Verify Secret', 'Run Migrations', 'Create Admin']
  return (
    <div className="flex items-center gap-0 mb-8" role="list" aria-label="Setup steps">
      {steps.map((label, i) => {
        const idx   = i + 1
        const done  = idx < current
        const active = idx === current
        return (
          <div key={label} className="flex items-center" role="listitem">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-mono font-bold border transition-colors ${
                  done
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                    : active
                    ? 'bg-[var(--brand)]/20 border-[var(--brand)] text-[var(--brand)]'
                    : 'border-[var(--border)] text-[var(--muted-foreground)]'
                }`}
                aria-current={active ? 'step' : undefined}
              >
                {done ? '✓' : idx}
              </div>
              <span className={`text-[10px] font-mono whitespace-nowrap ${active ? 'text-foreground' : 'text-[var(--muted-foreground)]'}`}>
                {label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`h-px w-10 mx-1 mb-5 transition-colors ${done ? 'bg-emerald-500/40' : 'bg-[var(--border)]'}`} aria-hidden="true" />
            )}
          </div>
        )
      })}
    </div>
  )
}

function SetupWizard({ onComplete }) {
  const [step,        setStep]        = useState(1)
  const [secret,      setSecret]      = useState('')
  const [setupToken,  setSetupToken]  = useState('')
  const [migrations,  setMigrations]  = useState([])
  const [name,        setName]        = useState('')
  const [email,       setEmail]       = useState('')
  const [password,    setPassword]    = useState('')
  const [loading,     setLoading]     = useState(false)
  const [err,         setErr]         = useState('')

  /* ── Step 1: verify JWT secret ─────────────────────────────── */
  async function handleVerifySecret(e) {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      const res  = await fetch('/api/setup/verify-secret', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ secret }),
      })
      const json = await res.json()
      if (!res.ok) {
        setErr(json?.error?.message ?? 'Incorrect secret. Check your JWT_SECRET env var.')
      } else {
        setSetupToken(json.data.setupToken)
        setStep(2)
      }
    } catch {
      setErr('Network error — could not reach the server.')
    } finally {
      setLoading(false)
    }
  }

  /* ── Step 2: run migrations ────────────────────────────────── */
  const handleMigrate = useCallback(async () => {
    setErr('')
    setLoading(true)
    try {
      const res  = await fetch('/api/setup/migrate', {
        method:  'POST',
        headers: { 'x-setup-token': setupToken },
      })
      const json = await res.json()
      if (!res.ok) {
        if (res.status === 409) {
          // Already complete — skip to step 3
          setStep(3)
        } else {
          setErr(json?.error?.message ?? 'Migration failed. See server logs.')
        }
      } else {
        setMigrations(json.data.results ?? [])
        setStep(3)
      }
    } catch {
      setErr('Network error — could not reach the server.')
    } finally {
      setLoading(false)
    }
  }, [setupToken])

  // Auto-run migrations when step 2 mounts
  useEffect(() => {
    if (step === 2 && setupToken) {
      handleMigrate()
    }
  }, [step, setupToken, handleMigrate])

  /* ── Step 3: create first admin ────────────────────────────── */
  async function handleCreateAdmin(e) {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      const res  = await fetch('/api/setup/create-admin', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', 'x-setup-token': setupToken },
        body:    JSON.stringify({ name, email, password }),
      })
      const json = await res.json()
      if (!res.ok) {
        const fieldErr = json?.error?.fields
        if (fieldErr?.length) {
          setErr(fieldErr.map((f) => `${f.field}: ${f.message}`).join(' · '))
        } else {
          setErr(json?.error?.message ?? 'Failed to create admin user.')
        }
      } else {
        onComplete()
        window.location.href = json.data.redirectTo ?? '/backoffice'
      }
    } catch {
      setErr('Network error — could not reach the server.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ background: 'rgba(10,10,11,0.92)', backdropFilter: 'blur(6px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-title"
    >
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xl shadow-black/60 p-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <span className="w-8 h-8 rounded bg-[var(--brand)] flex items-center justify-center shrink-0" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path d="M3 13 L8 3 L13 13" stroke="#0A0A0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            </svg>
          </span>
          <div>
            <h2 id="setup-title" className="text-sm font-semibold text-foreground">AuctionCloud Setup</h2>
            <p className="text-[11px] text-[var(--muted-foreground)] font-mono">First-run configuration required</p>
          </div>
        </div>

        <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed mb-6">
          The database is not yet initialised. Complete the 3-step wizard to run migrations and create the first admin account.
        </p>

        <StepIndicator current={step} />

        {/* ── Step 1 ── */}
        {step === 1 && (
          <form onSubmit={handleVerifySecret} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="setup-secret" className="text-[12px] font-semibold text-[var(--muted-foreground)] uppercase tracking-widest font-mono">
                JWT Secret
              </label>
              <input
                id="setup-secret"
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Paste your JWT_SECRET value"
                required
                className="w-full px-3 py-2.5 bg-[var(--background)] border border-[var(--border)] rounded text-sm text-foreground font-mono placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--brand)] transition-colors"
                autoComplete="off"
                aria-describedby={err ? 'setup-err' : undefined}
              />
              <p className="text-[11px] text-[var(--muted-foreground)] leading-relaxed">
                Enter the exact value of <code className="font-mono text-[var(--brand)]">JWT_SECRET</code> from your server environment. This proves you have deployment access. The value is never stored in the browser.
              </p>
            </div>
            {err && <p id="setup-err" className="text-[12px] text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2" role="alert">{err}</p>}
            <button
              type="submit"
              disabled={loading || !secret}
              className="w-full py-2.5 rounded bg-foreground text-[var(--background)] text-sm font-semibold hover:bg-foreground/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Verifying...' : 'Verify Secret →'}
            </button>
          </form>
        )}

        {/* ── Step 2 ── */}
        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-foreground">Running migrations…</p>
              {loading && (
                <div className="flex items-center gap-2 text-[12px] text-[var(--muted-foreground)]">
                  <span className="w-3 h-3 rounded-full border-2 border-[var(--brand)] border-t-transparent animate-spin" aria-hidden="true" />
                  Applying SQL migration files…
                </div>
              )}
              {migrations.length > 0 && (
                <ul className="flex flex-col gap-1 mt-1" aria-label="Migration results">
                  {migrations.map((m) => (
                    <li key={m.file} className="flex items-center justify-between text-[11px] font-mono py-1 border-b border-[var(--border)] last:border-0">
                      <span className="text-[var(--muted-foreground)] truncate">{m.file}</span>
                      <span className={`shrink-0 ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold ${m.status === 'applied' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-[var(--border)] text-[var(--muted-foreground)]'}`}>
                        {m.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {err && (
              <div className="flex flex-col gap-2">
                <p className="text-[12px] text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2" role="alert">{err}</p>
                <button
                  onClick={handleMigrate}
                  className="w-full py-2.5 rounded bg-foreground text-[var(--background)] text-sm font-semibold hover:bg-foreground/90 transition-colors"
                >
                  Retry migrations →
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── Step 3 ── */}
        {step === 3 && (
          <form onSubmit={handleCreateAdmin} className="flex flex-col gap-4">
            <p className="text-[12px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded px-3 py-2">
              Migrations complete. Now create your admin account.
            </p>
            {[
              { id: 'setup-name',     label: 'Full Name',      type: 'text',     val: name,     set: setName,     ph: 'Alice Smith' },
              { id: 'setup-email',    label: 'Email',          type: 'email',    val: email,    set: setEmail,    ph: 'alice@example.com' },
              { id: 'setup-password', label: 'Password',       type: 'password', val: password, set: setPassword, ph: 'Min. 8 characters' },
            ].map(({ id, label, type, val, set, ph }) => (
              <div key={id} className="flex flex-col gap-1.5">
                <label htmlFor={id} className="text-[12px] font-semibold text-[var(--muted-foreground)] uppercase tracking-widest font-mono">
                  {label}
                </label>
                <input
                  id={id}
                  type={type}
                  value={val}
                  onChange={(e) => set(e.target.value)}
                  placeholder={ph}
                  required
                  className="w-full px-3 py-2.5 bg-[var(--background)] border border-[var(--border)] rounded text-sm text-foreground placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--brand)] transition-colors"
                />
              </div>
            ))}
            {err && <p className="text-[12px] text-red-400 bg-red-500/10 border border-red-500/20 rounded px-3 py-2" role="alert">{err}</p>}
            <button
              type="submit"
              disabled={loading || !name || !email || !password}
              className="w-full py-2.5 rounded bg-[var(--brand)] text-[var(--background)] text-sm font-semibold hover:bg-[var(--brand-dim)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Creating admin...' : 'Create admin & go to backoffice →'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

/* ── Navigation ────────────────────────────────────────────────── */
function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-200 ${
        scrolled ? 'bg-[var(--background)]/95 backdrop-blur border-b border-[var(--border)]' : 'bg-transparent'
      }`}
    >
      <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-6 h-6 rounded bg-[var(--brand)] flex items-center justify-center">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path d="M2 12 L7 2 L12 12" stroke="#0A0A0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            </svg>
          </span>
          <span className="text-sm font-semibold text-foreground tracking-tight">AuctionCloud</span>
          <span className="hidden sm:inline text-[10px] font-mono text-[var(--muted-foreground)] border border-[var(--border)] rounded px-1.5 py-0.5">AS</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          <Link href="/auctions" className="px-3 py-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition-colors rounded hover:bg-[var(--surface)]">
            Auctions
          </Link>
          {DEBUG_MODE && (
            <Link href="/docs" className="px-3 py-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition-colors rounded hover:bg-[var(--surface)]">
              Docs
            </Link>
          )}
          <Link href="/backoffice" className="px-3 py-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition-colors rounded hover:bg-[var(--surface)]">
            Admin
          </Link>
        </nav>

        {/* Desktop CTAs */}
        <div className="hidden md:flex items-center gap-2">
          <Link
            href="/login"
            className="px-3.5 py-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition-colors"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="px-3.5 py-1.5 rounded bg-foreground text-[var(--background)] text-sm font-semibold hover:bg-foreground/90 transition-colors"
          >
            Get started
          </Link>
        </div>

        {/* Mobile hamburger */}
        <button
          className="md:hidden p-2 text-[var(--muted-foreground)] hover:text-foreground"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            {menuOpen ? (
              <>
                <line x1="3" y1="3" x2="15" y2="15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="15" y1="3" x2="3" y2="15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </>
            ) : (
              <>
                <line x1="3" y1="5" x2="15" y2="5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="3" y1="9" x2="15" y2="9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="3" y1="13" x2="15" y2="13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
              </>
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--background)] px-6 py-4 flex flex-col gap-1">
          <Link href="/auctions" className="py-2 text-sm text-[var(--muted-foreground)] hover:text-foreground" onClick={() => setMenuOpen(false)}>Auctions</Link>
          {DEBUG_MODE && (
            <Link href="/docs" className="py-2 text-sm text-[var(--muted-foreground)] hover:text-foreground" onClick={() => setMenuOpen(false)}>Docs</Link>
          )}
          <Link href="/backoffice" className="py-2 text-sm text-[var(--muted-foreground)] hover:text-foreground" onClick={() => setMenuOpen(false)}>Admin</Link>
          <div className="border-t border-[var(--border)] my-2 pt-2 flex gap-3">
            <Link href="/login" className="text-sm text-[var(--muted-foreground)] hover:text-foreground" onClick={() => setMenuOpen(false)}>Log in</Link>
            <Link href="/register" className="text-sm font-semibold text-[var(--brand)]" onClick={() => setMenuOpen(false)}>Get started</Link>
          </div>
        </div>
      )}
    </header>
  )
}

/* ── Stat card ─────────────────────────────────────────────────── */
function StatCard({ metric, label, sub }) {
  return (
    <div className="flex flex-col gap-1 p-6 border-r border-[var(--border)] last:border-r-0">
      <p className="text-2xl font-bold text-foreground">{metric}</p>
      <p className="text-sm font-semibold text-[var(--muted-foreground)]">{label}</p>
      {sub && <p className="text-xs font-mono text-[var(--brand)] mt-0.5">{sub}</p>}
    </div>
  )
}

/* ── Feature card ──────────────────────────────────────────────── */
function FeatureCard({ icon, title, desc }) {
  return (
    <div className="p-5 border border-[var(--border)] rounded-lg bg-[var(--surface)] flex flex-col gap-3 hover:border-[var(--brand)]/30 transition-colors">
      <span className="text-[var(--brand)] text-lg" aria-hidden="true">{icon}</span>
      <div>
        <p className="text-sm font-semibold text-foreground mb-1">{title}</p>
        <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">{desc}</p>
      </div>
    </div>
  )
}

/* ── Step ──────────────────────────────────────────────────────── */
function Step({ n, title, desc, cta, href }) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div className="w-7 h-7 rounded-full border border-[var(--brand)] flex items-center justify-center shrink-0">
          <span className="text-[11px] font-mono font-bold text-[var(--brand)]">{n}</span>
        </div>
        {n < 4 && <div className="w-px flex-1 mt-2 bg-[var(--border)]" aria-hidden="true" />}
      </div>
      <div className="pb-8">
        <p className="text-sm font-semibold text-foreground mb-1">{title}</p>
        <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed mb-2">{desc}</p>
        {cta && (
          <Link href={href} className="text-[12px] font-semibold text-[var(--brand)] hover:underline underline-offset-2">
            {cta} →
          </Link>
        )}
      </div>
    </div>
  )
}

/* ── Main page ─────────────────────────────────────────────────── */
export default function LandingPage() {
  const [setupNeeded, setSetupNeeded] = useState(false)
  const [setupChecked, setSetupChecked] = useState(false)

  useEffect(() => {
    fetch('/api/setup/status')
      .then((r) => r.json())
      .then((json) => {
        setSetupNeeded(json?.data?.needed === true)
        setSetupChecked(true)
      })
      .catch(() => setSetupChecked(true))
  }, [])

  return (
    <>
      {/* Setup wizard — renders as full-screen overlay when DB is uninitialised */}
      {setupChecked && setupNeeded && (
        <SetupWizard onComplete={() => setSetupNeeded(false)} />
      )}

      <Navbar />

      <main>
        {/* ── Hero ──────────────────────────────────────────────── */}
        <section className="pt-36 pb-24 px-6 max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            {/* Left col */}
            <div>
              <span className="inline-flex items-center gap-2 text-[11px] font-mono text-[var(--brand)] border border-[var(--brand)]/30 bg-[var(--brand-glow)] rounded-full px-3 py-1 mb-6 uppercase tracking-widest">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand)] animate-pulse" aria-hidden="true" />
                ENCS 691K &mdash; Winter 2026
              </span>
              <h1 className="text-4xl sm:text-5xl font-bold text-foreground leading-tight tracking-tight text-balance mb-6">
                Real-time auctions,<br />
                <span className="text-[var(--brand)]">built for the cloud.</span>
              </h1>
              <p className="text-base text-[var(--muted-foreground)] leading-relaxed mb-8 max-w-md text-pretty">
                A full-stack SaaS auction system. Register, list items, and compete in live 5-minute auctions — powered by WebSockets, ACID transactions, and Vercel edge infrastructure.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="px-5 py-2.5 rounded bg-foreground text-[var(--background)] text-sm font-semibold hover:bg-foreground/90 transition-colors"
                >
                  Start bidding
                </Link>
                <Link
                  href="/auctions"
                  className="px-5 py-2.5 rounded border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-foreground hover:border-[var(--accent)] bg-[var(--surface)] transition-colors"
                >
                  Browse auctions
                </Link>
                {DEBUG_MODE && (
                  <Link
                    href="/docs"
                    className="px-5 py-2.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition-colors"
                  >
                    Docs →
                  </Link>
                )}
              </div>
            </div>

            {/* Right col — mock auction card */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-2xl shadow-black/40">
              {/* Card header */}
              <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
                  <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-widest">Live auction</span>
                </div>
                <span className="text-[11px] font-mono text-[var(--muted-foreground)]">Closes in 04:37</span>
              </div>
              {/* Card body */}
              <div className="p-5">
                <p className="text-xs font-mono text-[var(--muted-foreground)] mb-1">LOT #0042</p>
                <p className="text-base font-semibold text-foreground mb-1">Sony WH-1000XM5</p>
                <p className="text-[13px] text-[var(--muted-foreground)] mb-5 leading-relaxed">
                  Noise-cancelling headphones, like-new condition.
                </p>
                <div className="flex items-end justify-between mb-5">
                  <div>
                    <p className="text-[11px] text-[var(--muted-foreground)] mb-0.5">Current bid</p>
                    <p className="text-2xl font-bold text-[var(--brand)]">$187.00</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-[var(--muted-foreground)] mb-0.5">Starting</p>
                    <p className="text-sm font-mono text-[var(--muted-foreground)]">$50.00</p>
                  </div>
                </div>
                {/* Bid row */}
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-[var(--background)] rounded border border-[var(--border)] px-3 py-2 text-sm text-[var(--muted-foreground)] font-mono">
                    $195.00
                  </div>
                  <button className="px-4 py-2 rounded bg-[var(--brand)] text-[var(--background)] text-sm font-semibold hover:bg-[var(--brand-dim)] transition-colors" tabIndex={-1} aria-hidden="true">
                    Place bid
                  </button>
                </div>
                {/* Bid history */}
                <div className="mt-4 space-y-1">
                  {[
                    { user: 'user_8f2a', amount: '$187.00', time: '12s ago' },
                    { user: 'user_3c91', amount: '$175.00', time: '48s ago' },
                    { user: 'user_8f2a', amount: '$160.00', time: '1m ago' },
                  ].map((b, i) => (
                    <div key={i} className="flex items-center justify-between py-1 border-b border-[var(--border)] last:border-0">
                      <span className="text-[11px] font-mono text-[var(--muted-foreground)]">{b.user}</span>
                      <span className="text-[11px] font-semibold text-foreground">{b.amount}</span>
                      <span className="text-[10px] text-[var(--muted-foreground)]">{b.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Stats bar ────────────────────────────────────────── */}
        <section className="border-y border-[var(--border)] bg-[var(--surface)]" aria-label="Platform statistics">
          <div className="max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 divide-x divide-[var(--border)]">
            <StatCard metric="5 min" label="Auction windows" sub="Auto-restart on 0 bids" />
            
            <StatCard metric="Real-time" label="WebSocket events" sub="Pusher Channels" />
            <StatCard metric="Zero" label="Manual deploys" sub="Vercel Cron — every minute" />
          </div>
        </section>

        {/* ── Features grid ────────────────────────────────────── */}
        <section className="py-24 px-6 max-w-6xl mx-auto" aria-labelledby="features-heading">
          <div className="mb-12">
            <p className="text-[11px] font-mono text-[var(--brand)] uppercase tracking-widest mb-3">Platform</p>
            <h2 id="features-heading" className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight text-balance">
              Everything needed for live auctions.
            </h2>
            <p className="mt-3 text-[var(--muted-foreground)] max-w-xl text-pretty text-[15px]">
              Built to industry standards for ENCS 691K — every feature traces directly to a functional or non-functional requirement.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <FeatureCard
              icon="⬡"
              title="Real-time bid feed"
              desc="Every bid instantly pushed to all watchers via Pusher WebSocket channels. No polling, no refresh."
            />
            <FeatureCard
              icon="⬡"
              title="5-minute auction lifecycle"
              desc="Auctions automatically close via Vercel Cron every minute. No bids? The auction restarts indefinitely."
            />
            <FeatureCard
              icon="⬡"
              title="ACID bid integrity"
              desc="Each bid runs in a SERIALIZABLE transaction with FOR UPDATE locking. Race conditions are structurally impossible."
            />
            <FeatureCard
              icon="⬡"
              title="JWT authentication"
              desc="Stateless auth with httpOnly cookies. Separate middleware guards for user routes and the admin backoffice."
            />
            <FeatureCard
              icon="⬡"
              title="Transactional email"
              desc="Winner, loser, and auction-restarted notifications sent via SMTP with a full retry log in the database."
            />
            <FeatureCard
              icon="⬡"
              title="Admin backoffice"
              desc="Database migrations, user management, audit log, test runner — all in a protected admin panel."
            />
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────── */}
        <section className="py-24 px-6 border-t border-[var(--border)]" aria-labelledby="how-heading">
          <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-start">
            <div>
              <p className="text-[11px] font-mono text-[var(--brand)] uppercase tracking-widest mb-3">How it works</p>
              <h2 id="how-heading" className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight text-balance mb-4">
                From registration to winning bid.
              </h2>
              <p className="text-[15px] text-[var(--muted-foreground)] leading-relaxed max-w-md text-pretty">
                Four steps. No friction. Designed for the standard cloud SaaS user flow defined in the ENCS 691K project specification.
              </p>
            </div>
            <div>
              <Step
                n={1}
                title="Create an account"
                desc="Register with name, email, and password. Your account is active immediately — no email verification gate."
                cta="Register now"
                href="/register"
              />
              <Step
                n={2}
                title="Browse active auctions"
                desc="See all live auctions with real-time current prices and countdown timers. No account needed to browse."
                cta="Browse auctions"
                href="/auctions"
              />
              <Step
                n={3}
                title="Place a bid"
                desc="Enter any amount strictly greater than the current price. Your bid is locked in instantly via an ACID transaction."
                cta="Log in to bid"
                href="/login"
              />
              <Step
                n={4}
                title="Win and get notified"
                desc="When time runs out, the highest bidder wins. You get a winner email; outbid participants get a loser notification."
                cta="View docs"
                href="/docs"
              />
            </div>
          </div>
        </section>

        {/* ── CTA banner ───────────────────────────────────────── */}
        <section className="border-t border-[var(--border)] bg-[var(--surface)] py-20 px-6">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight mb-2 text-balance">
                Ready to start bidding?
              </h2>
              <p className="text-[var(--muted-foreground)] text-[15px] max-w-md text-pretty">
                Create a free account and join live auctions in under 30 seconds.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                href="/register"
                className="px-5 py-2.5 rounded bg-foreground text-[var(--background)] text-sm font-semibold hover:bg-foreground/90 transition-colors"
              >
                Get started free
              </Link>
              <Link
                href="/login"
                className="px-5 py-2.5 rounded border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-foreground bg-[var(--background)] transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/backoffice"
                className="px-5 py-2.5 rounded border border-[var(--brand)]/30 text-sm text-[var(--brand)] hover:bg-[var(--brand-glow)] transition-colors"
              >
                Admin panel
              </Link>
            </div>
          </div>
        </section>

        {/* ── Footer ───────────────────────────────────────────── */}
        <footer className="border-t border-[var(--border)] py-8 px-6">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded bg-[var(--brand)] flex items-center justify-center" aria-hidden="true">
                <svg width="10" height="10" viewBox="0 0 14 14" fill="none">
                  <path d="M2 12 L7 2 L12 12" stroke="#0A0A0B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                </svg>
              </span>
              <span className="text-xs font-semibold text-[var(--muted-foreground)]">AuctionCloud AS</span>
              <span className="text-[10px] font-mono text-[var(--muted-foreground)] opacity-50">&mdash; ENCS 691K · Concordia University · Winter 2026</span>
            </div>
            <nav className="flex items-center gap-4" aria-label="Footer navigation">
              <Link href="/auctions" className="text-[12px] text-[var(--muted-foreground)] hover:text-foreground transition-colors">Auctions</Link>
              <Link href="/login" className="text-[12px] text-[var(--muted-foreground)] hover:text-foreground transition-colors">Log in</Link>
              <Link href="/register" className="text-[12px] text-[var(--muted-foreground)] hover:text-foreground transition-colors">Register</Link>
              {DEBUG_MODE && (
                <Link href="/docs" className="text-[12px] text-[var(--muted-foreground)] hover:text-foreground transition-colors">Docs</Link>
              )}
              <Link href="/backoffice" className="text-[12px] text-[var(--muted-foreground)] hover:text-foreground transition-colors">Admin</Link>
            </nav>
          </div>
        </footer>
      </main>
    </>
  )
}
