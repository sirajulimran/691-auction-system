'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

/**
 * /setup — Bootstrap Setup Page
 *
 * Accessible to everyone with no auth. Used to run the initial database
 * migrations before any users exist. Gated by JWT_SECRET or CRON_SECRET
 * as a passphrase to prove the caller is the server owner.
 *
 * Auto-disables (shows "already bootstrapped" state) once all migrations
 * have been applied.
 */
export default function SetupPage() {
  const router = useRouter()
  const [passphrase, setPassphrase] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [status, setStatus] = useState(null)   // { bootstrapped, appliedCount, totalCount, pendingCount }
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)

  // On mount — check current DB state.
  useEffect(() => {
    fetch('/api/setup')
      .then((r) => r.json())
      .then((json) => {
        setStatus(json.data)
        setLoading(false)
      })
      .catch(() => {
        setStatus({ bootstrapped: false, appliedCount: 0, totalCount: 0, pendingCount: 0 })
        setLoading(false)
      })
  }, [])

  async function handleRun(e) {
    e.preventDefault()
    setRunning(true)
    setError(null)
    setResults(null)
    setSuccess(false)

    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase }),
      })
      const json = await res.json()

      if (!json.success) {
        setError(json.error?.message ?? 'Unknown error.')
        setRunning(false)
        return
      }

      setResults(json.data.results)
      setSuccess(true)
      setStatus((prev) => ({
        ...prev,
        bootstrapped: true,
        appliedCount: (prev?.appliedCount ?? 0) + (json.data.ran ?? 0),
        pendingCount: 0,
      }))
    } catch (err) {
      setError('Network error — check the console.')
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--background)] font-mono flex flex-col">

      {/* Top bar */}
      <header className="border-b border-[var(--border)] px-6 py-4 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2 text-[var(--foreground)] hover:text-[var(--primary)] transition-colors">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="7" height="7" rx="1.5" fill="var(--primary)" />
            <rect x="11" y="2" width="7" height="7" rx="1.5" fill="var(--foreground)" opacity="0.4" />
            <rect x="2" y="11" width="7" height="7" rx="1.5" fill="var(--foreground)" opacity="0.4" />
            <rect x="11" y="11" width="7" height="7" rx="1.5" fill="var(--foreground)" opacity="0.2" />
          </svg>
          <span className="text-sm font-semibold tracking-tight">AuctionCloud AS</span>
        </a>
        <span className="text-xs text-[var(--muted-foreground)] border border-[var(--border)] rounded px-2 py-0.5">
          First-run setup
        </span>
      </header>

      {/* Main */}
      <main className="flex-1 flex items-start justify-center pt-20 px-4">
        <div className="w-full max-w-lg">

          {/* Title */}
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-mono text-[var(--primary)] border border-[var(--primary)]/30 bg-[var(--primary)]/10 rounded px-2 py-0.5">
                BOOTSTRAP
              </span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--foreground)] mb-2">
              Database Setup
            </h1>
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
              Run all pending SQL migrations to initialise the database schema.
              Enter your <code className="text-[var(--primary)] bg-[var(--primary)]/10 px-1 rounded">JWT_SECRET</code> or{' '}
              <code className="text-[var(--primary)] bg-[var(--primary)]/10 px-1 rounded">CRON_SECRET</code> as
              the passphrase to authenticate this operation.
            </p>
          </div>

          {/* Status card */}
          {loading ? (
            <div className="border border-[var(--border)] rounded-lg p-4 mb-6 bg-[var(--card)] animate-pulse">
              <div className="h-4 bg-[var(--border)] rounded w-1/2 mb-2" />
              <div className="h-3 bg-[var(--border)] rounded w-1/3" />
            </div>
          ) : (
            <div className={`border rounded-lg p-4 mb-6 ${
              status?.bootstrapped
                ? 'border-emerald-500/30 bg-emerald-500/5'
                : 'border-amber-500/30 bg-amber-500/5'
            }`}>
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-2 h-2 rounded-full ${status?.bootstrapped ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <span className="text-sm font-semibold text-[var(--foreground)]">
                  {status?.bootstrapped ? 'Database is bootstrapped' : 'Database not yet initialised'}
                </span>
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">
                {status?.appliedCount ?? 0} of {status?.totalCount ?? '—'} migrations applied
                {status?.pendingCount > 0 && ` · ${status.pendingCount} pending`}
              </p>
            </div>
          )}

          {/* Already fully migrated */}
          {!loading && status?.bootstrapped && status?.pendingCount === 0 && !success && (
            <div className="border border-[var(--border)] rounded-lg p-6 bg-[var(--card)] text-center">
              <p className="text-sm text-[var(--muted-foreground)] mb-4">
                All migrations are applied. The system is ready.
              </p>
              <div className="flex gap-3 justify-center flex-wrap">
                <a
                  href="/backoffice/settings"
                  className="px-4 py-2 rounded text-sm font-medium bg-[var(--primary)] text-white hover:opacity-90 transition-opacity"
                >
                  Go to Settings
                </a>
                <a
                  href="/login"
                  className="px-4 py-2 rounded text-sm font-medium border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors"
                >
                  Log in
                </a>
              </div>
            </div>
          )}

          {/* Success result */}
          {success && (
            <div className="border border-emerald-500/30 bg-emerald-500/5 rounded-lg p-5 mb-6">
              <p className="text-sm font-semibold text-emerald-400 mb-3">
                Migrations complete — {results?.length ?? 0} file(s) applied
              </p>
              <div className="space-y-1 mb-4">
                {results?.map((r) => (
                  <div key={r.file} className="flex items-center justify-between text-xs">
                    <span className="text-[var(--muted-foreground)] font-mono">{r.file}</span>
                    <span className={`font-semibold ${r.status === 'applied' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {r.status} · {r.duration_ms}ms
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex gap-3 flex-wrap">
                <a
                  href="/backoffice/settings"
                  className="px-4 py-2 rounded text-sm font-medium bg-[var(--primary)] text-white hover:opacity-90 transition-opacity"
                >
                  Open Settings
                </a>
                <a
                  href="/register"
                  className="px-4 py-2 rounded text-sm font-medium border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--primary)] transition-colors"
                >
                  Create admin account
                </a>
              </div>
            </div>
          )}

          {/* Form — only show if not already done */}
          {!loading && (!status?.bootstrapped || status?.pendingCount > 0) && !success && (
            <form onSubmit={handleRun} className="border border-[var(--border)] rounded-lg p-6 bg-[var(--card)]">
              <div className="mb-5">
                <label htmlFor="passphrase" className="block text-xs font-semibold text-[var(--muted-foreground)] mb-2 uppercase tracking-wider">
                  Server Passphrase
                </label>
                <div className="relative">
                  <input
                    id="passphrase"
                    type={showPass ? 'text' : 'password'}
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Paste your JWT_SECRET or CRON_SECRET…"
                    required
                    autoComplete="off"
                    className="w-full bg-[var(--background)] border border-[var(--border)] rounded px-3 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--primary)] pr-10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((p) => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    aria-label={showPass ? 'Hide passphrase' : 'Show passphrase'}
                  >
                    {showPass ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[var(--muted-foreground)]">
                  Find this value in your Vercel project{' '}
                  <strong className="text-[var(--foreground)]">Settings → Vars</strong>.
                </p>
              </div>

              {error && (
                <div className="mb-4 px-3 py-2.5 rounded border border-red-500/30 bg-red-500/5 text-xs text-red-400">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={running || !passphrase.trim()}
                className="w-full py-2.5 rounded text-sm font-semibold bg-[var(--primary)] text-white hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity flex items-center justify-center gap-2"
              >
                {running && (
                  <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
                  </svg>
                )}
                {running ? 'Running migrations…' : 'Run migrations'}
              </button>

              <p className="mt-3 text-xs text-[var(--muted-foreground)] text-center">
                This page auto-disables once all migrations are applied.
              </p>
            </form>
          )}

          {/* Help */}
          <div className="mt-6 border border-[var(--border)] rounded-lg p-4 bg-[var(--card)]">
            <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-2">Where to find your passphrase</p>
            <ol className="space-y-1 text-xs text-[var(--muted-foreground)] list-decimal list-inside">
              <li>Click the <strong className="text-[var(--foreground)]">Settings</strong> icon in the top-right of this v0 window</li>
              <li>Go to <strong className="text-[var(--foreground)]">Vars</strong></li>
              <li>Copy the value of <code className="text-[var(--primary)]">JWT_SECRET</code> or <code className="text-[var(--primary)]">CRON_SECRET</code></li>
              <li>Paste it above and click <strong className="text-[var(--foreground)]">Run migrations</strong></li>
            </ol>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border)] px-6 py-4 flex items-center justify-between">
        <span className="text-xs text-[var(--muted-foreground)]">AuctionCloud AS · ENCS 691K · Concordia University</span>
        <a href="/" className="text-xs text-[var(--muted-foreground)] hover:text-[var(--primary)] transition-colors">
          Back to home
        </a>
      </footer>
    </div>
  )
}
