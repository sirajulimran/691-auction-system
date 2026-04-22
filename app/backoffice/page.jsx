'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

/**
 * Backoffice overview dashboard.
 *
 * Displays 4 stat cards (total users, active auctions, bids today,
 * emails sent today), a recent bids feed, and the last 5 admin
 * audit log entries. All data is fetched client-side on mount.
 *
 * @returns {JSX.Element}
 */
export default function BackofficePage() {
  const [stats,     setStats]     = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [cronState, setCronState] = useState({ running: false, result: null, error: null })

  useEffect(() => {
    async function load() {
      try {
        const [usersRes, auctionsRes, auditRes] = await Promise.all([
          fetch('/api/admin/users?page=1&limit=1'),
          fetch('/api/auctions?page=1&limit=100'),
          fetch('/api/admin/audit-log?page=1&limit=5'),
        ])
        const usersBody    = usersRes.ok    ? await usersRes.json()    : null
        const auctionsBody = auctionsRes.ok ? await auctionsRes.json() : null
        const auditBody    = auditRes.ok    ? await auditRes.json()    : null

        // Auctions API: GET /api/auctions → { data: [...], pagination: {} }  — data IS the array
        const allAuctions = Array.isArray(auctionsBody?.data) ? auctionsBody.data : []
        const activeCount = allAuctions.filter((a) => a.status === 'ACTIVE').length

        // Users API: GET /api/admin/users → { data: { rows: [], pagination: {} } }
        const totalUsers = usersBody?.data?.pagination?.total ?? '—'

        // Audit API: GET /api/admin/audit-log → { data: { rows: [], pagination: {} } }
        const auditEntries = Array.isArray(auditBody?.data?.rows) ? auditBody.data.rows : []

        setStats({
          totalUsers,
          activeAuctions: activeCount,
          recentAuctions: allAuctions.slice(0, 5),
          auditEntries,
        })
      } catch {
        setStats({ error: true })
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  async function runCron() {
    setCronState({ running: true, result: null, error: null })
    try {
      // Use the admin-authenticated endpoint — never call the real cron route
      // from the client because CRON_SECRET is a server-only env var and
      // would always be undefined here.
      const res  = await fetch('/api/admin/cron/run', { method: 'POST' })
      const body = await res.json()
      if (!res.ok) {
        setCronState({ running: false, result: null, error: body?.message ?? `HTTP ${res.status}` })
        return
      }
      setCronState({ running: false, result: body?.data ?? body, error: null })
    } catch (err) {
      setCronState({ running: false, result: null, error: err.message })
    }
  }

  const statCards = [
    { label: 'Total Users',      value: stats?.totalUsers     ?? '—', color: 'text-[var(--brand)]'    },
    { label: 'Active Auctions',  value: stats?.activeAuctions ?? '—', color: 'text-emerald-400'        },
    { label: 'Auctions (total)', value: stats?.recentAuctions?.length !== undefined ? (stats?.totalAuctions ?? stats?.recentAuctions?.length ?? '—') : '—', color: 'text-sky-400' },
    { label: 'Audit Entries',    value: stats?.auditEntries?.length  ?? '—', color: 'text-purple-400'  },
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-semibold text-foreground tracking-tight">Overview</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
          System status and recent activity.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.label}
            className="rounded-lg border border-border bg-[var(--surface)] p-5 flex flex-col gap-2"
          >
            <span className="text-xs text-[var(--muted-foreground)] font-medium">{card.label}</span>
            {loading
              ? <div className="h-7 w-16 rounded bg-[var(--accent)] animate-pulse" />
              : <span className={`text-2xl font-bold font-mono ${card.color}`}>{card.value}</span>
            }
          </div>
        ))}
      </div>

      {/* Manual Cron Trigger */}
      <div className="rounded-lg border border-border bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Auction Close Cron</h2>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Manually close expired auctions, trigger Pusher events, and send winner/loser emails.
              In production this runs automatically every minute via Vercel Cron.
            </p>
          </div>
          <button
            onClick={runCron}
            disabled={cronState.running}
            className="shrink-0 px-4 py-2 rounded-md text-sm font-medium bg-[var(--brand)] text-[var(--brand-foreground)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            {cronState.running ? 'Running...' : 'Run Now'}
          </button>
        </div>
        {cronState.result && (
          <div className="mt-3 rounded-md bg-emerald-500/10 border border-emerald-500/20 px-4 py-2.5 text-xs text-emerald-400 font-mono">
            {cronState.result.processed === 0
              ? 'No expired auctions to process right now.'
              : `Done — ${cronState.result.closed ?? 0} closed, ${cronState.result.restarted ?? 0} restarted`}
            {cronState.result.partialErrors?.length > 0 && (
              <span className="block mt-1 text-amber-400">
                {cronState.result.partialErrors.length} auction(s) had errors — check server logs.
              </span>
            )}
          </div>
        )}
        {cronState.error && (
          <div className="mt-3 rounded-md bg-red-500/10 border border-red-500/20 px-4 py-2.5 text-xs text-red-400 font-mono">
            Error: {cronState.error}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Auctions */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-foreground">Recent Auctions</h2>
            <Link href="/backoffice/auctions" className="text-xs text-[var(--brand)] hover:underline">
              View all
            </Link>
          </div>
          <div className="rounded-lg border border-border bg-[var(--surface)] overflow-hidden">
            {loading ? (
              <div className="p-4 space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-5 rounded bg-[var(--accent)] animate-pulse" />
                ))}
              </div>
            ) : stats?.recentAuctions?.length === 0 ? (
              <div className="p-6 text-center text-sm text-[var(--muted-foreground)]">
                No auctions yet. <Link href="/backoffice/auctions" className="text-[var(--brand)] hover:underline">Create one</Link>
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-4 py-2.5 text-[var(--muted-foreground)] font-medium">Title</th>
                    <th className="text-left px-4 py-2.5 text-[var(--muted-foreground)] font-medium">Status</th>
                    <th className="text-right px-4 py-2.5 text-[var(--muted-foreground)] font-medium">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.recentAuctions ?? []).map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-0 hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-4 py-2.5 text-foreground font-medium truncate max-w-[140px]">{a.title}</td>
                      <td className="px-4 py-2.5"><StatusBadge status={a.status} /></td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--muted-foreground)]">
                        ${Number(a.current_price ?? a.starting_price).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Audit Log */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-foreground">Audit Log</h2>
            <Link href="/backoffice/settings?tab=audit" className="text-xs text-[var(--brand)] hover:underline">
              View all
            </Link>
          </div>
          <div className="rounded-lg border border-border bg-[var(--surface)] overflow-hidden">
            {loading ? (
              <div className="p-4 space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="h-5 rounded bg-[var(--accent)] animate-pulse" />
                ))}
              </div>
            ) : stats?.auditEntries?.length === 0 ? (
              <div className="p-6 text-center text-sm text-[var(--muted-foreground)]">
                No audit entries yet.
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-4 py-2.5 text-[var(--muted-foreground)] font-medium">Action</th>
                    <th className="text-left px-4 py-2.5 text-[var(--muted-foreground)] font-medium">Outcome</th>
                    <th className="text-right px-4 py-2.5 text-[var(--muted-foreground)] font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats?.auditEntries ?? []).map((entry) => (
                    <tr key={entry.id} className="border-b border-border last:border-0 hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-4 py-2.5">
                        <span className="font-mono text-[var(--brand)]">{entry.action}</span>
                      </td>
                      <td className="px-4 py-2.5">
                        <OutcomeBadge outcome={entry.outcome} />
                      </td>
                      <td className="px-4 py-2.5 text-right text-[var(--muted-foreground)]">
                        {new Date(entry.created_at).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

/* ── Shared badge components ────────────────────────────────────── */
function StatusBadge({ status }) {
  const map = {
    ACTIVE:     'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    CLOSED:     'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
    RESTARTING: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  }
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border font-mono ${map[status] ?? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'}`}>
      {status}
    </span>
  )
}

function OutcomeBadge({ outcome }) {
  const map = {
    SUCCESS: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    FAILURE: 'bg-red-500/10 text-red-400 border-red-500/20',
    PARTIAL: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  }
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border font-mono ${map[outcome] ?? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'}`}>
      {outcome}
    </span>
  )
}
