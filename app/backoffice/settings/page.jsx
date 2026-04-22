'use client'

import { useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

// ─── Tab constants ───────────────────────────────────────────────────────────
const TABS = [
  { id: 'env',      label: 'Environment'  },
  { id: 'database', label: 'Database'     },
  { id: 'scripts',  label: 'Scripts'      },
  { id: 'audit',    label: 'Audit Log'    },
]

// ─── Tiny shared primitives ───────────────────────────────────────────────────

function TabBar({ active, onChange }) {
  return (
    <div className="flex border-b border-[var(--border)] mb-6">
      {TABS.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`px-5 py-3 text-sm font-medium transition-colors ${
            active === t.id
              ? 'text-[var(--brand)] border-b-2 border-[var(--brand)] -mb-px'
              : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

function Badge({ variant, children }) {
  const styles = {
    green:  'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30',
    red:    'bg-red-500/10 text-red-400 border border-red-500/30',
    amber:  'bg-amber-500/10 text-amber-400 border border-amber-500/30',
    grey:   'bg-[var(--surface)] text-[var(--muted-foreground)] border border-[var(--border)]',
    brand:  'bg-[var(--brand-glow)] text-[var(--brand)] border border-[var(--brand)]/30',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-mono ${styles[variant] ?? styles.grey}`}>
      {children}
    </span>
  )
}

function SectionTitle({ children }) {
  return <h3 className="text-sm font-semibold text-[var(--foreground)] mb-3">{children}</h3>
}

function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded bg-[var(--surface)] ${className}`} />
}

// ─── Tab 1 · Environment ──────────────────────────────────────────────────────

function EnvTab() {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/admin/env')
      .then((r) => r.json())
      .then((j) => setData(j.data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <Skeleton className="h-64 w-full" />

  return (
    <div className="space-y-6">
      {/* Summary bar */}
      <div className={`flex items-center gap-3 px-4 py-3 rounded-lg border ${
        data.missing > 0
          ? 'bg-red-500/5 border-red-500/30 text-red-400'
          : 'bg-emerald-500/5 border-emerald-500/30 text-emerald-400'
      }`}>
        <span className="text-sm font-medium">
          {data.total - data.missing} / {data.total} variables configured
        </span>
        {data.missing > 0 && (
          <span className="text-xs">{data.missing} missing — check Settings → Vars in the v0 project panel</span>
        )}
      </div>

      {data.groups.map((group) => (
        <div key={group.category}>
          <SectionTitle>{group.category}</SectionTitle>
          <div className="rounded-lg border border-[var(--border)] overflow-hidden">
            <table className="w-full text-sm">
              <tbody>
                {group.vars.map((v, i) => (
                  <tr key={v.key} className={i % 2 === 0 ? 'bg-[var(--surface)]' : 'bg-[var(--background)]'}>
                    <td className="px-4 py-2.5 font-mono text-[var(--foreground)] text-xs">{v.key}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Badge variant={v.set ? 'green' : 'red'}>
                        {v.set ? 'Set' : 'Missing'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Tab 2 · Database ─────────────────────────────────────────────────────────

function DatabaseTab() {
  const [status,      setStatus]      = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [migrating,   setMigrating]   = useState(false)
  const [migrateLog,  setMigrateLog]  = useState(null)
  const [resetModal,  setResetModal]  = useState(false)
  const [resetInput,  setResetInput]  = useState('')
  const [resetting,   setResetting]   = useState(false)
  const [resetResult, setResetResult] = useState(null)

  const loadStatus = useCallback(() => {
    setLoading(true)
    fetch('/api/admin/db/status')
      .then((r) => r.json())
      .then((j) => setStatus(j.data))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { loadStatus() }, [loadStatus])

  async function handleMigrate() {
    setMigrating(true)
    setMigrateLog(null)
    const res = await fetch('/api/admin/db/migrate', { method: 'POST' })
    const json = await res.json()
    setMigrateLog(json)
    setMigrating(false)
    loadStatus()
  }

  async function handleReset() {
    if (resetInput !== 'RESET CONFIRMED') return
    setResetting(true)
    const res = await fetch('/api/admin/db/reset', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ passphrase: process.env.NEXT_PUBLIC_RESET_HINT ?? resetInput }),
    })
    const json = await res.json()
    setResetResult(json)
    setResetting(false)
    setResetModal(false)
    setResetInput('')
    loadStatus()
  }

  const pending = status?.migrations?.filter((m) => !m.applied).length ?? 0

  if (loading) return <Skeleton className="h-96 w-full" />

  return (
    <div className="space-y-8">
      {/* Migration Status */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <SectionTitle>Migration Status</SectionTitle>
          <button
            onClick={handleMigrate}
            disabled={migrating || pending === 0}
            className="px-4 py-1.5 text-xs font-medium rounded-md bg-[var(--brand)] text-[var(--primary-foreground)] disabled:opacity-40 hover:bg-[var(--brand-dim)] transition-colors"
          >
            {migrating ? 'Running…' : pending > 0 ? `Run ${pending} Migration${pending > 1 ? 's' : ''}` : 'Up to date'}
          </button>
        </div>
        <div className="rounded-lg border border-[var(--border)] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--surface)]">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--foreground)]">File</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-[var(--foreground)]">Status</th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-[var(--foreground)]">Applied At</th>
              </tr>
            </thead>
            <tbody>
              {status.migrations.map((m, i) => (
                <tr key={m.file} className={i % 2 === 0 ? 'bg-[var(--background)]' : 'bg-[var(--surface)]'}>
                  <td className="px-4 py-2.5 font-mono text-xs text-[var(--foreground)]">{m.file}</td>
                  <td className="px-4 py-2.5 text-center">
                    <Badge variant={m.applied ? 'green' : 'amber'}>
                      {m.applied ? 'Applied' : 'Pending'}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-[var(--muted-foreground)]">
                    {m.applied_at ? new Date(m.applied_at).toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Migration result log */}
        {migrateLog && (
          <div className={`mt-3 px-4 py-3 rounded-lg border text-xs font-mono ${
            migrateLog.success
              ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/5 border-red-500/30 text-red-400'
          }`}>
            {migrateLog.message ?? (migrateLog.success ? 'Done' : 'Failed')}
          </div>
        )}
      </div>

      {/* Table Stats */}
      <div>
        <SectionTitle>Table Status</SectionTitle>
        <div className="rounded-lg border border-[var(--border)] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--surface)]">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--foreground)]">Table</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-[var(--foreground)]">Exists</th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-[var(--foreground)]">Rows</th>
              </tr>
            </thead>
            <tbody>
              {status.tables.map((t, i) => (
                <tr key={t.name} className={i % 2 === 0 ? 'bg-[var(--background)]' : 'bg-[var(--surface)]'}>
                  <td className="px-4 py-2.5 font-mono text-xs text-[var(--foreground)]">{t.name}</td>
                  <td className="px-4 py-2.5 text-center">
                    <Badge variant={t.exists ? 'green' : 'red'}>{t.exists ? 'Yes' : 'No'}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-[var(--muted-foreground)]">
                    {t.rows !== null ? t.rows.toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Danger Zone */}
      <div>
        <SectionTitle>Danger Zone</SectionTitle>
        <div className="rounded-lg border border-red-500/30 bg-red-500/5 px-5 py-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-red-400">Reset Database</p>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Drops all tables and re-runs all migrations. This cannot be undone.
            </p>
          </div>
          <button
            onClick={() => setResetModal(true)}
            className="px-4 py-1.5 text-xs font-semibold rounded-md bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-colors shrink-0"
          >
            Reset Database
          </button>
        </div>
        {resetResult && (
          <div className={`mt-3 px-4 py-3 rounded-lg border text-xs font-mono ${
            resetResult.success
              ? 'bg-emerald-500/5 border-emerald-500/30 text-emerald-400'
              : 'bg-red-500/5 border-red-500/30 text-red-400'
          }`}>
            {resetResult.message ?? (resetResult.success ? 'Reset complete' : 'Reset failed')}
          </div>
        )}
      </div>

      {/* Reset Confirmation Modal */}
      {resetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-red-500/30 bg-[var(--card)] p-6 shadow-2xl">
            <h3 className="text-base font-bold text-red-400 mb-1">Confirm Database Reset</h3>
            <p className="text-xs text-[var(--muted-foreground)] mb-4">
              All data will be permanently deleted and all migrations re-applied.
              Type <span className="font-mono font-bold text-[var(--foreground)]">RESET CONFIRMED</span> to proceed.
            </p>
            <input
              type="text"
              value={resetInput}
              onChange={(e) => setResetInput(e.target.value)}
              placeholder="RESET CONFIRMED"
              className="w-full px-3 py-2 text-sm font-mono rounded-md border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-1 focus:ring-red-500 mb-4"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setResetModal(false); setResetInput('') }}
                className="px-4 py-1.5 text-xs rounded-md border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReset}
                disabled={resetInput !== 'RESET CONFIRMED' || resetting}
                className="px-4 py-1.5 text-xs font-semibold rounded-md bg-red-600 text-white disabled:opacity-40 hover:bg-red-700 transition-colors"
              >
                {resetting ? 'Resetting…' : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Tab 3 · Scripts ──────────────────────────────────────────────────────────

function ScriptsTab() {
  const [scripts,   setScripts]   = useState([])
  const [selected,  setSelected]  = useState('')
  const [running,   setRunning]   = useState(false)
  const [output,    setOutput]    = useState(null)

  useEffect(() => {
    fetch('/api/admin/scripts')
      .then((r) => r.json())
      .then((j) => {
        setScripts(j.data?.scripts ?? [])
        if (j.data?.scripts?.length) setSelected(j.data.scripts[0].file)
      })
  }, [])

  async function handleRun() {
    if (!selected) return
    setRunning(true)
    setOutput(null)
    const res  = await fetch('/api/admin/scripts/run', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ file: selected }),
    })
    const json = await res.json()
    setOutput(json)
    setRunning(false)
  }

  const selectedScript = scripts.find((s) => s.file === selected)

  return (
    <div className="space-y-6">
      <div>
        <SectionTitle>Select Script</SectionTitle>
        <div className="flex items-center gap-3">
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            className="flex-1 px-3 py-2 text-sm font-mono rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--ring)]"
          >
            {scripts.map((s) => (
              <option key={s.file} value={s.file}>{s.file}</option>
            ))}
          </select>
          {selectedScript && (
            <Badge variant={selectedScript.type === 'sql' ? 'brand' : 'amber'}>
              {selectedScript.type.toUpperCase()}
            </Badge>
          )}
          <button
            onClick={handleRun}
            disabled={!selected || running}
            className="px-4 py-2 text-xs font-semibold rounded-md bg-[var(--brand)] text-[var(--primary-foreground)] disabled:opacity-40 hover:bg-[var(--brand-dim)] transition-colors"
          >
            {running ? 'Running…' : 'Run Script'}
          </button>
        </div>
      </div>

      {output && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <SectionTitle>Output</SectionTitle>
            <Badge variant={output.data?.exit_code === 0 ? 'green' : 'red'}>
              exit {output.data?.exit_code ?? (output.success ? 0 : 1)}
            </Badge>
            {output.data?.duration_ms && (
              <span className="text-xs text-[var(--muted-foreground)] font-mono">{output.data.duration_ms}ms</span>
            )}
          </div>
          <pre className="p-4 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono text-[var(--foreground)] overflow-x-auto whitespace-pre-wrap max-h-64 overflow-y-auto">
            {output.data?.stdout || output.message || '(no output)'}
            {output.data?.stderr ? `\n[stderr]\n${output.data.stderr}` : ''}
          </pre>
        </div>
      )}
    </div>
  )
}

// ─── Tab 4 · Audit Log ────────────────────────────────────────────────────────

const ACTION_COLORS = {
  MIGRATE:    'brand',
  DB_RESET:   'red',
  RUN_SCRIPT: 'amber',
  RUN_TESTS:  'grey',
  ENV_CHECK:  'grey',
}

function AuditLogTab() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [action,  setAction]  = useState('')
  const [page,    setPage]    = useState(1)
  const [meta,    setMeta]    = useState(null)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams({ page, limit: 20 })
    if (action) params.set('action', action)
    fetch(`/api/admin/audit-log?${params}`)
      .then((r) => r.json())
      .then((j) => {
        setEntries(j.data?.rows ?? [])
        setMeta(j.data?.pagination ?? null)
      })
      .finally(() => setLoading(false))
  }, [page, action])

  useEffect(() => { load() }, [load])

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select
          value={action}
          onChange={(e) => { setAction(e.target.value); setPage(1) }}
          className="px-3 py-1.5 text-xs font-mono rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] focus:outline-none"
        >
          <option value="">All actions</option>
          {['MIGRATE','DB_RESET','RUN_SCRIPT','RUN_TESTS','ENV_CHECK'].map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <span className="text-xs text-[var(--muted-foreground)]">
          {meta ? `${meta.total} entries` : ''}
        </span>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full" />
      ) : entries.length === 0 ? (
        <p className="text-sm text-[var(--muted-foreground)] py-8 text-center">No audit log entries yet.</p>
      ) : (
        <div className="rounded-lg border border-[var(--border)] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[var(--surface)]">
              <tr>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--foreground)]">Time</th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--foreground)]">Action</th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-[var(--foreground)]">Detail</th>
                <th className="px-4 py-2.5 text-center text-xs font-semibold text-[var(--foreground)]">Outcome</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={e.id} className={i % 2 === 0 ? 'bg-[var(--background)]' : 'bg-[var(--surface)]'}>
                  <td className="px-4 py-2.5 font-mono text-xs text-[var(--muted-foreground)] whitespace-nowrap">
                    {new Date(e.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge variant={ACTION_COLORS[e.action] ?? 'grey'}>{e.action}</Badge>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[var(--muted-foreground)] max-w-xs truncate">{e.detail ?? '—'}</td>
                  <td className="px-4 py-2.5 text-center">
                    <Badge variant={e.outcome === 'SUCCESS' ? 'green' : e.outcome === 'PARTIAL' ? 'amber' : 'red'}>
                      {e.outcome}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {meta && meta.total_pages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1 text-xs rounded border border-[var(--border)] text-[var(--muted-foreground)] disabled:opacity-40 hover:text-[var(--foreground)] transition-colors"
          >
            Prev
          </button>
          <span className="text-xs text-[var(--muted-foreground)] font-mono">
            {page} / {meta.total_pages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(meta.total_pages, p + 1))}
            disabled={page === meta.total_pages}
            className="px-3 py-1 text-xs rounded border border-[var(--border)] text-[var(--muted-foreground)] disabled:opacity-40 hover:text-[var(--foreground)] transition-colors"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function SettingsContent() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const activeTab    = searchParams.get('tab') ?? 'env'

  function handleTabChange(id) {
    router.push(`/backoffice/settings?tab=${id}`, { scroll: false })
  }

  return (
    <main className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-[var(--foreground)] tracking-tight">Settings</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          Environment variables, database operations, script runner, and audit log.
        </p>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6">
        <TabBar active={activeTab} onChange={handleTabChange} />

        {activeTab === 'env'      && <EnvTab />}
        {activeTab === 'database' && <DatabaseTab />}
        {activeTab === 'scripts'  && <ScriptsTab />}
        {activeTab === 'audit'    && <AuditLogTab />}
      </div>
    </main>
  )
}

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsContent />
    </Suspense>
  )
}
