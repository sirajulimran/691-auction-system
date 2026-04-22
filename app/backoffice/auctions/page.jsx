'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'

/**
 * Backoffice auctions management page.
 *
 * Displays a paginated, filterable table of all auctions with
 * status badge, current price, bid count, close timestamp, and
 * seller. Filterable by status via dropdown. Fetches from
 * GET /api/auctions passing the admin JWT cookie automatically.
 *
 * @returns {JSX.Element}
 */
export default function BackofficeAuctionsPage() {
  const [auctions,     setAuctions]     = useState([])
  const [pagination,   setPagination]   = useState({ total: 0, page: 1, limit: 20, totalPages: 1 })
  const [loading,      setLoading]      = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [actionState,  setActionState]  = useState({}) // { [id]: 'cancelling' | 'deleting' | 'error' }
  const [selectedIds,  setSelectedIds]  = useState(new Set())
  const [bulkState,    setBulkState]    = useState({ running: false, result: null })

  const loadAuctions = useCallback(async (page = 1, status = '') => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page, limit: 20 })
      if (status) params.set('status', status)
      const res  = await fetch(`/api/auctions?${params}`)
      const body = await res.json()
      setAuctions(body?.data ?? [])
      setPagination(body?.pagination ?? { total: 0, page: 1, limit: 20, totalPages: 1 })
    } catch {
      setAuctions([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAuctions(1, statusFilter)
    setSelectedIds(new Set()) // clear selection on filter change
  }, [loadAuctions, statusFilter])

  // --- Selection helpers ---
  const allIds        = auctions.map((a) => a.id)
  const allSelected   = allIds.length > 0 && allIds.every((id) => selectedIds.has(id))
  const someSelected  = allIds.some((id) => selectedIds.has(id))

  function toggleAll() {
    setSelectedIds(allSelected ? new Set() : new Set(allIds))
  }

  function toggleOne(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  // --- Bulk actions ---
  async function bulkAction(action) {
    const ids = [...selectedIds]
    if (ids.length === 0) return

    const confirmMsg = action === 'cancel'
      ? `Force-cancel ${ids.length} auction(s)? They will be closed immediately with no winner.`
      : `Permanently delete ${ids.length} auction(s)? Auctions with bids will be skipped.`
    if (!confirm(confirmMsg)) return

    setBulkState({ running: true, result: null })
    try {
      const res  = await fetch('/api/admin/auctions/bulk', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ action, ids }),
      })
      const body = await res.json()
      setBulkState({ running: false, result: body?.data ?? null })
      setSelectedIds(new Set())
      loadAuctions(pagination.page, statusFilter)
    } catch (err) {
      setBulkState({ running: false, result: { error: err.message } })
    }
  }

  async function cancelAuction(id) {
    if (!confirm('Force-cancel this auction? It will be closed immediately with no winner.')) return
    setActionState((s) => ({ ...s, [id]: 'cancelling' }))
    try {
      const res = await fetch(`/api/admin/auctions/${id}`, { method: 'PATCH' })
      if (!res.ok) {
        const body = await res.json()
        alert(body?.message ?? 'Failed to cancel auction.')
        setActionState((s) => ({ ...s, [id]: 'error' }))
        return
      }
      setActionState((s) => { const n = { ...s }; delete n[id]; return n })
      loadAuctions(pagination.page, statusFilter)
    } catch {
      setActionState((s) => ({ ...s, [id]: 'error' }))
    }
  }

  async function deleteAuction(id) {
    if (!confirm('Permanently delete this auction? This cannot be undone.')) return
    setActionState((s) => ({ ...s, [id]: 'deleting' }))
    try {
      const res = await fetch(`/api/admin/auctions/${id}`, { method: 'DELETE' })
      const body = await res.json()
      if (!res.ok) {
        alert(body?.message ?? 'Failed to delete auction.')
        setActionState((s) => ({ ...s, [id]: 'error' }))
        return
      }
      setActionState((s) => { const n = { ...s }; delete n[id]; return n })
      loadAuctions(pagination.page, statusFilter)
    } catch {
      setActionState((s) => ({ ...s, [id]: 'error' }))
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight">Auctions</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
            {pagination.total} total auctions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs bg-[var(--surface)] border border-border rounded px-2.5 py-1.5 text-[var(--muted-foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--ring)]"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="CLOSED">CLOSED</option>
            <option value="RESTARTING">RESTARTING</option>
          </select>
        </div>
      </div>

      {/* Bulk action toolbar — appears when rows are selected */}
      {someSelected && (
        <div className="flex items-center justify-between px-4 py-2.5 rounded-lg border border-[var(--brand)]/30 bg-[var(--brand)]/5">
          <span className="text-xs font-medium text-[var(--brand)]">
            {selectedIds.size} auction{selectedIds.size !== 1 ? 's' : ''} selected
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => bulkAction('cancel')}
              disabled={bulkState.running}
              className="text-xs px-3 py-1.5 rounded border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {bulkState.running ? 'Running...' : 'Cancel selected'}
            </button>
            <button
              onClick={() => bulkAction('delete')}
              disabled={bulkState.running}
              className="text-xs px-3 py-1.5 rounded border border-red-500/30 text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {bulkState.running ? 'Running...' : 'Delete selected'}
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-[var(--muted-foreground)] hover:text-foreground transition-colors px-2"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Bulk result feedback */}
      {bulkState.result && !bulkState.running && (
        <div className={`px-4 py-2.5 rounded-lg border text-xs font-mono ${bulkState.result.error ? 'border-red-500/20 bg-red-500/5 text-red-400' : 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400'}`}>
          {bulkState.result.error
            ? `Error: ${bulkState.result.error}`
            : `Done — ${bulkState.result.ok ?? 0} succeeded, ${bulkState.result.skipped ?? 0} skipped, ${bulkState.result.failed ?? 0} failed`}
          <button onClick={() => setBulkState({ running: false, result: null })} className="ml-3 text-[var(--muted-foreground)] hover:text-foreground">dismiss</button>
        </div>
      )}

      <div className="rounded-lg border border-border bg-[var(--surface)] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-6 rounded bg-[var(--accent)] animate-pulse" />
            ))}
          </div>
        ) : auctions.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--muted-foreground)]">
            No auctions found.
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="px-4 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      ref={(el) => { if (el) el.indeterminate = someSelected && !allSelected }}
                      onChange={toggleAll}
                      aria-label="Select all auctions on this page"
                      className="rounded border-border accent-[var(--brand)] cursor-pointer"
                    />
                  </th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Title</th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Status</th>
                  <th className="text-right px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Price</th>
                  <th className="text-right px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Bids</th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Closes</th>
                  <th className="text-right px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {auctions.map((a) => (
                  <tr
                    key={a.id}
                    className={`border-b border-border last:border-0 transition-colors ${selectedIds.has(a.id) ? 'bg-[var(--brand)]/5' : 'hover:bg-[var(--surface-hover)]'}`}
                  >
                    <td className="px-4 py-3 w-8">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(a.id)}
                        onChange={() => toggleOne(a.id)}
                        aria-label={`Select ${a.title}`}
                        className="rounded border-border accent-[var(--brand)] cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground max-w-[200px] truncate">{a.title}</td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[var(--muted-foreground)]">
                      ${Number(a.current_price ?? a.starting_price).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-[var(--muted-foreground)]">
                      {a.bid_count ?? 0}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--muted-foreground)] font-mono">
                      {a.close_at ? new Date(a.close_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/backoffice/auctions/${a.id}`}
                          className="text-xs px-2.5 py-1 rounded border border-border text-[var(--muted-foreground)] hover:bg-[var(--accent)] hover:text-foreground transition-colors"
                        >
                          View bids
                        </Link>
                        {a.status === 'ACTIVE' && (
                          <button
                            onClick={() => cancelAuction(a.id)}
                            disabled={!!actionState[a.id]}
                            className="text-xs px-2.5 py-1 rounded border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            {actionState[a.id] === 'cancelling' ? 'Cancelling...' : 'Cancel'}
                          </button>
                        )}
                        {a.bid_count === 0 && (
                          <button
                            onClick={() => deleteAuction(a.id)}
                            disabled={!!actionState[a.id]}
                            className="text-xs px-2.5 py-1 rounded border border-red-500/30 text-red-400 hover:bg-red-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            {actionState[a.id] === 'deleting' ? 'Deleting...' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                <span className="text-xs text-[var(--muted-foreground)]">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => loadAuctions(pagination.page - 1, statusFilter)}
                    disabled={pagination.page <= 1}
                    className="text-xs px-3 py-1.5 rounded border border-border text-[var(--muted-foreground)] hover:bg-[var(--accent)] disabled:opacity-40 transition-colors"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => loadAuctions(pagination.page + 1, statusFilter)}
                    disabled={pagination.page >= pagination.totalPages}
                    className="text-xs px-3 py-1.5 rounded border border-border text-[var(--muted-foreground)] hover:bg-[var(--accent)] disabled:opacity-40 transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    ACTIVE:     'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    CLOSED:     'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
    RESTARTING: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  }
  return (
    <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-medium border ${map[status] ?? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'}`}>
      {status}
    </span>
  )
}
