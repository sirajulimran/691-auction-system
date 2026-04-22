'use client'

import { useState, useCallback } from 'react'

/**
 * StatusIcon renders a pass/fail/pending indicator for a single test result.
 *
 * @param {{ status: 'passed'|'failed'|'pending' }} props
 */
function StatusIcon({ status }) {
  if (status === 'passed') {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
        ✓
      </span>
    )
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red-500/15 text-red-400 text-xs font-bold">
        ✗
      </span>
    )
  }
  return (
    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--accent)] text-[var(--muted-foreground)] text-xs font-bold">
      –
    </span>
  )
}

/**
 * TestFileRow renders a collapsible row for a single test file result.
 *
 * @param {{ result: object }} props
 */
function TestFileRow({ result }) {
  const [open, setOpen] = useState(result.tests.some((t) => t.status === 'failed'))
  const passed  = result.tests.filter((t) => t.status === 'passed').length
  const failed  = result.tests.filter((t) => t.status === 'failed').length
  const total   = result.tests.length
  const allPass = failed === 0

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden mb-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[var(--surface-hover)] transition-colors"
        aria-expanded={open}
      >
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${allPass ? 'bg-emerald-400' : 'bg-red-400'}`} />
        <span className="font-mono text-xs text-[var(--foreground)] flex-1 truncate">{result.file}</span>
        <span className="text-xs font-mono text-[var(--muted-foreground)] flex-shrink-0">
          {passed}/{total}
        </span>
        <span className={`text-xs transition-transform ${open ? 'rotate-90' : ''}`}>›</span>
      </button>

      {open && (
        <div className="border-t border-[var(--border)] divide-y divide-[var(--border)]">
          {result.tests.map((test, i) => (
            <div key={i} className="px-4 py-2">
              <div className="flex items-start gap-3">
                <StatusIcon status={test.status} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-mono truncate ${test.status === 'failed' ? 'text-red-400' : 'text-[var(--foreground)]'}`}>
                    {test.name}
                  </p>
                  {test.failureMessages?.length > 0 && (
                    <pre className="mt-2 p-2 rounded bg-red-500/10 border border-red-500/20 text-xs text-red-400 overflow-x-auto whitespace-pre-wrap">
                      {test.failureMessages.join('\n')}
                    </pre>
                  )}
                </div>
                <span className="text-xs text-[var(--muted-foreground)] flex-shrink-0 font-mono">
                  {test.duration_ms}ms
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * SummaryBar renders the final pass/fail/skip/duration summary after a run.
 *
 * @param {{ summary: object }} props
 */
function SummaryBar({ summary }) {
  const { passed, failed, skipped, total, duration_ms } = summary
  const allPass = failed === 0

  return (
    <div className={`rounded-lg border px-4 py-3 flex items-center gap-4 flex-wrap mb-6 ${
      allPass
        ? 'border-emerald-500/30 bg-emerald-500/10'
        : 'border-red-500/30 bg-red-500/10'
    }`}>
      <span className={`text-sm font-semibold ${allPass ? 'text-emerald-400' : 'text-red-400'}`}>
        {allPass ? 'All tests passed' : `${failed} test${failed !== 1 ? 's' : ''} failed`}
      </span>
      <span className="text-xs font-mono text-emerald-400">{passed} passed</span>
      {failed > 0 && <span className="text-xs font-mono text-red-400">{failed} failed</span>}
      {skipped > 0 && <span className="text-xs font-mono text-[var(--muted-foreground)]">{skipped} skipped</span>}
      <span className="text-xs font-mono text-[var(--muted-foreground)]">{total} total</span>
      <span className="text-xs font-mono text-[var(--muted-foreground)] ml-auto">{(duration_ms / 1000).toFixed(2)}s</span>
    </div>
  )
}

/**
 * TestsPage — Backoffice test runner panel.
 *
 * Allows an admin to select a suite (unit / feature / all) and execution mode
 * (sandbox / live) and run Vitest tests directly from the browser.
 * Results are displayed in real time as each test file completes.
 * Traces to FR-27, FR-34, FR-35, FR-36, NFR-15.
 */
export default function TestsPage() {
  const [suite,   setSuite]   = useState('unit')
  const [mode,    setMode]    = useState('sandbox')
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState(null)
  const [error,   setError]   = useState(null)

  // Email delivery test state
  const [emailState, setEmailState] = useState({ running: false, result: null, error: null, template: 'NEW_AUCTION', to: '' })

  async function sendTestEmail() {
    const { template, to } = emailState
    if (!to.trim()) return
    setEmailState((s) => ({ ...s, running: true, result: null, error: null }))
    try {
      const res  = await fetch('/api/admin/test-email', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ template, to: to.trim() }),
      })
      const body = await res.json()
      if (!res.ok) {
        setEmailState((s) => ({ ...s, running: false, result: null, error: body?.message ?? `HTTP ${res.status}` }))
        return
      }
      setEmailState((s) => ({ ...s, running: false, result: body?.data ?? body, error: null }))
    } catch (err) {
      setEmailState((s) => ({ ...s, running: false, result: null, error: err.message }))
    }
  }

  /**
   * Submits the test run request and updates UI with results.
   */
  const handleRun = useCallback(async () => {
    if (running) return

    // Live mode requires explicit confirmation — NFR-14 style safety.
    if (mode === 'live') {
      const confirmed = window.confirm(
        'You are about to run tests against the LIVE production database.\n\n' +
        'Only read-only annotated tests will run.\n\n' +
        'Confirm to proceed.'
      )
      if (!confirmed) return
    }

    setRunning(true)
    setResults(null)
    setError(null)

    try {
      const res = await fetch('/api/admin/tests/run', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ suite, mode }),
      })
      const json = await res.json()

      if (!res.ok) {
        // Our jsonError envelope puts message at root level, not nested under error.
        setError(json.message || json.error?.message || 'Test runner failed')
        return
      }

      setResults(json.data)
    } catch (err) {
      setError(err.message || 'Network error')
    } finally {
      setRunning(false)
    }
  }, [suite, mode, running])

  return (
    <main className="p-6 max-w-5xl mx-auto">

      {/* ── Page header ── */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-[var(--foreground)] tracking-tight">Test Runner</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-1">
          Run unit and feature tests against the sandbox or live environment. Traces to FR-34.
        </p>
      </div>

      {/* ── Configuration panel ── */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Suite selector */}
          <div>
            <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-3">
              Test Suite
            </p>
            <div className="flex flex-col gap-2">
              {[
                { value: 'unit',    label: 'Unit Tests',         desc: '__tests__/unit/**   · Fast < 5s' },
                { value: 'feature', label: 'Feature Tests',      desc: '__tests__/feature/** · Moderate 5–30s' },
                { value: 'all',     label: 'All Tests',          desc: 'Unit + Feature combined' },
              ].map(({ value, label, desc }) => (
                <label
                  key={value}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    suite === value
                      ? 'border-[var(--brand)] bg-[var(--brand-glow)]'
                      : 'border-[var(--border)] hover:border-[var(--muted-foreground)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="suite"
                    value={value}
                    checked={suite === value}
                    onChange={() => setSuite(value)}
                    className="mt-0.5 accent-[var(--brand)]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[var(--foreground)]">{label}</p>
                    <p className="text-xs text-[var(--muted-foreground)] font-mono">{desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Mode selector */}
          <div>
            <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-3">
              Execution Mode
            </p>
            <div className="flex flex-col gap-2">
              {[
                {
                  value:   'sandbox',
                  label:   'Sandbox',
                  desc:    'Uses TEST_DATABASE_URL — isolated DB, safe for write tests',
                  safe:    true,
                },
                {
                  value:   'live',
                  label:   'Live',
                  desc:    'Uses DATABASE_URL — production DB, read-only tests only',
                  safe:    false,
                },
              ].map(({ value, label, desc, safe }) => (
                <label
                  key={value}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    mode === value
                      ? safe
                        ? 'border-[var(--brand)] bg-[var(--brand-glow)]'
                        : 'border-amber-500/50 bg-amber-500/10'
                      : 'border-[var(--border)] hover:border-[var(--muted-foreground)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={value}
                    checked={mode === value}
                    onChange={() => setMode(value)}
                    className="mt-0.5 accent-[var(--brand)]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-[var(--foreground)]">{label}</p>
                      {!safe && (
                        <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 font-mono">
                          caution
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)] font-mono">{desc}</p>
                  </div>
                </label>
              ))}
            </div>

            {mode === 'live' && (
              <div className="mt-3 p-3 rounded-lg border border-amber-500/30 bg-amber-500/10">
                <p className="text-xs text-amber-400 font-medium">Live mode warning</p>
                <p className="text-xs text-amber-400/80 mt-0.5">
                  Only files annotated with{' '}
                  <code className="font-mono bg-amber-500/10 px-1 rounded">{'// @test-mode: read-only'}</code>{' '}
                  will be included. No write operations are permitted.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Run button */}
        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={handleRun}
            disabled={running}
            className="px-5 py-2.5 rounded-lg bg-[var(--brand)] text-[var(--primary-foreground)] text-sm font-semibold hover:bg-[var(--brand-dim)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
          >
            {running ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-[var(--primary-foreground)] border-t-transparent animate-spin" />
                Running…
              </>
            ) : (
              'Run Tests'
            )}
          </button>

          {results && !running && (
            <button
              onClick={handleRun}
              className="px-4 py-2.5 rounded-lg border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:border-[var(--muted-foreground)] transition-colors"
            >
              Re-run
            </button>
          )}

          <span className="text-xs text-[var(--muted-foreground)] font-mono">
            {suite} · {mode}
          </span>
        </div>
      </div>

      {/* ── Error state ── */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 mb-6">
          <p className="text-sm font-semibold text-red-400">Runner error</p>
          <p className="text-xs text-red-400/80 font-mono mt-1">{error}</p>
        </div>
      )}

      {/* ── Results ── */}
      {results && (
        <div>
          <SummaryBar summary={results.summary} />
          <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider mb-3">
            Test Files ({results.results.length})
          </p>
          {results.results.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
              <p className="text-sm text-[var(--muted-foreground)]">No test files found for this suite.</p>
              <p className="text-xs text-[var(--muted-foreground)] font-mono mt-1">
                Create files in <code>__tests__/{suite}/</code> to get started.
              </p>
            </div>
          ) : (
            results.results.map((result, i) => (
              <TestFileRow key={i} result={result} />
            ))
          )}
        </div>
      )}

      {/* ── Empty idle state ── */}
      {!results && !running && !error && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
          <p className="text-sm text-[var(--muted-foreground)]">Configure a suite and mode, then click Run Tests.</p>
          <p className="text-xs text-[var(--muted-foreground)] font-mono mt-1 opacity-60">Results will appear here.</p>
        </div>
      )}

      {/* ── Email Delivery Test ── */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 mt-6">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Email Delivery</h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
            Send a real email using a production template to verify SMTP is working. Logged to email_log with SENT or FAILED status.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex flex-col gap-1">
            <label className="text-xs text-[var(--muted-foreground)] font-medium">Template</label>
            <select
              value={emailState.template}
              onChange={(e) => setEmailState((s) => ({ ...s, template: e.target.value, result: null, error: null }))}
              className="text-xs rounded-md border border-[var(--border)] bg-[var(--accent)] text-foreground px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
            >
              <option value="NEW_AUCTION">NEW_AUCTION — new listing notif</option>
              <option value="NEW_BID">NEW_BID — new bid notif</option>
              <option value="WINNER">WINNER — auction won</option>
              <option value="LOSER">LOSER — auction lost</option>
              <option value="RESTARTED">RESTARTED — auction extended</option>
            </select>
          </div>

          <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
            <label className="text-xs text-[var(--muted-foreground)] font-medium">Send to</label>
            <input
              type="email"
              placeholder="you@example.com"
              value={emailState.to}
              onChange={(e) => setEmailState((s) => ({ ...s, to: e.target.value, result: null, error: null }))}
              onKeyDown={(e) => e.key === 'Enter' && sendTestEmail()}
              className="text-xs rounded-md border border-[var(--border)] bg-[var(--accent)] text-foreground px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[var(--brand)] placeholder:text-[var(--muted-foreground)]"
            />
          </div>

          <button
            onClick={sendTestEmail}
            disabled={emailState.running || !emailState.to.trim()}
            className="shrink-0 px-4 py-2 rounded-lg bg-[var(--brand)] text-[var(--primary-foreground)] text-sm font-semibold hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            {emailState.running ? 'Sending...' : 'Send test'}
          </button>
        </div>

        {emailState.result && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-400 font-mono flex items-center justify-between">
            <span>Sent — {emailState.result.template} template delivered to {emailState.result.to}</span>
            <button onClick={() => setEmailState((s) => ({ ...s, result: null }))} className="ml-4 text-[var(--muted-foreground)] hover:text-foreground">dismiss</button>
          </div>
        )}
        {emailState.error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs font-mono flex items-start justify-between gap-3">
            <span className="text-red-400 break-all">{emailState.error}</span>
            <button onClick={() => setEmailState((s) => ({ ...s, error: null }))} className="shrink-0 text-[var(--muted-foreground)] hover:text-foreground">dismiss</button>
          </div>
        )}
      </div>
    </main>
  )
}
