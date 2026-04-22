'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import useSWR from 'swr'

const fetcher = (url) => fetch(url).then((r) => r.json())

const STATUS_BADGE = {
  SCHEDULED:  { label: 'Scheduled',  cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  ACTIVE:     { label: 'Live',       cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  CLOSED:     { label: 'Closed',     cls: 'bg-[var(--accent)] text-[var(--muted-foreground)] border-[var(--border)]' },
  RESTARTING: { label: 'Restarting', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
}

function StatusBadge({ status }) {
  const b = STATUS_BADGE[status] ?? STATUS_BADGE.CLOSED
  return (
    <span className={`inline-flex text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${b.cls}`}>
      {b.label}
    </span>
  )
}

/**
 * Countdown cell that ticks every second.
 */
function CountdownCell({ closeAt, status }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (status !== 'ACTIVE') return
    const id = setInterval(() => setTick((t) => t + 1), 1_000)
    return () => clearInterval(id)
  }, [status])

  if (status === 'SCHEDULED') return <span className="text-blue-400 text-xs font-mono">Scheduled</span>
  if (status !== 'ACTIVE') return <span className="text-[var(--muted-foreground)]">—</span>
  const diff = new Date(closeAt) - Date.now()
  if (diff <= 0) return <span className="text-amber-400 font-mono text-xs">Closing...</span>
  const h = Math.floor(diff / 3_600_000)
  const m = Math.floor((diff % 3_600_000) / 60_000)
  const s = Math.floor((diff % 60_000) / 1_000)
  const urgent = diff < 60_000
  return (
    <span className={`font-mono text-xs tabular-nums ${urgent ? 'text-amber-400' : 'text-[var(--brand)]'}`}>
      {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  )
}

/**
 * Create auction modal form.
 */
function CreateAuctionModal({ onClose, onCreated }) {
  const [form,     setForm]     = useState({ title: '', description: '', starting_price: '' })
  const [errors,   setErrors]   = useState({})
  const [apiError, setApiError] = useState('')
  const [loading,  setLoading]  = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
  }

  function validate() {
    const errs = {}
    if (!form.title.trim()) errs.title = 'Title is required.'
    if (!form.starting_price || isNaN(Number(form.starting_price)) || Number(form.starting_price) <= 0)
      errs.starting_price = 'Enter a positive starting price.'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }
    setLoading(true)
    try {
      const res  = await fetch('/api/auctions', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ ...form, starting_price: Number(form.starting_price) }),
      })
      const data = await res.json()
      if (!res.ok) { setApiError(data.message || 'Failed to create auction.'); return }
      onCreated(data.data)
      onClose()
    } catch {
      setApiError('Network error.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Create auction">
      <div className="w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">List new item</h2>
          <button onClick={onClose} aria-label="Close" className="text-[var(--muted-foreground)] hover:text-foreground">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" clipRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
            </svg>
          </button>
        </div>
        {apiError && <p role="alert" className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{apiError}</p>}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {[
            { id: 'title',          label: 'Title',          type: 'text',   placeholder: 'e.g. Vintage Rolex' },
            { id: 'description',    label: 'Description',    type: 'text',   placeholder: 'Optional details' },
            { id: 'starting_price', label: 'Starting price', type: 'number', placeholder: '0.00' },
          ].map(({ id, label, type, placeholder }) => (
            <div key={id} className="space-y-1.5">
              <label htmlFor={`modal-${id}`} className="block text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">{label}</label>
              <input
                id={`modal-${id}`}
                name={id}
                type={type}
                step={type === 'number' ? '0.01' : undefined}
                min={type === 'number' ? '0.01' : undefined}
                value={form[id]}
                onChange={handleChange}
                placeholder={placeholder}
                aria-invalid={!!errors[id]}
                className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-sm text-foreground placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)] transition"
              />
              {errors[id] && <p role="alert" className="text-xs text-red-400">{errors[id]}</p>}
            </div>
          ))}
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="flex-1 rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--muted-foreground)] hover:text-foreground transition">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="flex-1 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--brand-dim)] disabled:opacity-50 transition">
              {loading ? 'Creating...' : 'List item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/**
 * Shared auction table used by both tabs.
 */
function AuctionTable({ auctions, isLoading, emptyMessage, showSeller = false }) {
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
        ))}
      </div>
    )
  }

  if (auctions.length === 0) {
    return (
      <div className="text-center py-20 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <p className="text-sm text-[var(--muted-foreground)]">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--accent)]">
            <th className="text-left px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Item</th>
            <th className="text-left px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden sm:table-cell">Status</th>
            {showSeller && (
              <th className="text-left px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden md:table-cell">Seller</th>
            )}
            <th className="text-right px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Price</th>
            <th className="text-right px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden md:table-cell">Bids</th>
            <th className="text-right px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden lg:table-cell">Closes</th>
            <th className="px-5 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {auctions.map((a) => (
            <tr key={a.id} className="hover:bg-[var(--surface-hover)] transition">
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-3">
                  {a.image_url ? (
                    <img
                      src={a.image_url}
                      alt=""
                      className="h-10 w-14 rounded object-cover shrink-0 border border-[var(--border)]"
                    />
                  ) : (
                    <div className="h-10 w-14 rounded shrink-0 border border-[var(--border)] bg-[var(--accent)] flex items-center justify-center">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[var(--muted-foreground)]" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2"/>
                        <circle cx="8.5" cy="8.5" r="1.5"/>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 15l-5-5L5 21"/>
                      </svg>
                    </div>
                  )}
                  <div className="min-w-0">
                    <span className="font-medium text-foreground line-clamp-1">{a.title}</span>
                    {a.description && (
                      <span className="block text-xs text-[var(--muted-foreground)] line-clamp-1 mt-0.5">{a.description}</span>
                    )}
                  </div>
                </div>
              </td>
              <td className="px-5 py-3.5 hidden sm:table-cell">
                <StatusBadge status={a.status} />
              </td>
              {showSeller && (
                <td className="px-5 py-3.5 text-xs text-[var(--muted-foreground)] hidden md:table-cell">
                  {a.creator_name ?? '—'}
                </td>
              )}
              <td className="px-5 py-3.5 text-right font-mono text-foreground">
                ${Number(a.current_price ?? a.starting_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </td>
              <td className="px-5 py-3.5 text-right text-[var(--muted-foreground)] hidden md:table-cell">
                {a.bid_count ?? 0}
              </td>
              <td className="px-5 py-3.5 text-right hidden lg:table-cell">
                <CountdownCell closeAt={a.close_at} status={a.status} />
              </td>
              <td className="px-5 py-3.5 text-right">
                <Link
                  href={`/auctions/${a.id}`}
                  className="text-xs text-[var(--brand)] hover:opacity-80 transition font-medium"
                >
                  View
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Pagination({ page, totalPages, total, onPage }) {
  if (!totalPages || totalPages <= 1) return null
  return (
    <div className="flex items-center justify-between mt-6">
      <span className="text-xs text-[var(--muted-foreground)] font-mono">
        {total} item{total !== 1 ? 's' : ''} total
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPage(Math.max(1, page - 1))}
          disabled={page === 1}
          className="px-3 py-1.5 rounded-md border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 transition"
        >
          Previous
        </button>
        <span className="text-sm text-[var(--muted-foreground)] font-mono">{page} / {totalPages}</span>
        <button
          onClick={() => onPage(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          className="px-3 py-1.5 rounded-md border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 transition"
        >
          Next
        </button>
      </div>
    </div>
  )
}

/**
 * All Auctions tab — every auction across all statuses, filterable.
 */
function AllAuctionsTab() {
  const [page,         setPage]         = useState(1)
  const [statusFilter, setStatusFilter] = useState('')

  const params = new URLSearchParams({ page, limit: 20 })
  if (statusFilter) params.set('status', statusFilter)

  const { data, mutate, isLoading } = useSWR(
    `/api/auctions?${params}`,
    fetcher,
    { refreshInterval: 30_000 }
  )

  const auctions   = data?.data       ?? []
  const pagination = data?.pagination ?? {}

  return (
    <>
      {/* Controls */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-[var(--muted-foreground)]">
          {pagination.total != null ? `${pagination.total} auction${pagination.total !== 1 ? 's' : ''}` : ''}
        </p>
        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
            className="text-xs bg-[var(--surface)] border border-[var(--border)] rounded px-2.5 py-1.5 text-[var(--muted-foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--ring)]"
          >
            <option value="">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="ACTIVE">Active</option>
            <option value="CLOSED">Closed</option>
            <option value="RESTARTING">Restarting</option>
          </select>
          <Link
            href="/auctions/new"
            className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:opacity-90 transition"
          >
            List item
          </Link>
        </div>
      </div>

      <AuctionTable
        auctions={auctions}
        isLoading={isLoading}
        showSeller
        emptyMessage="No auctions found."
      />

      <Pagination
        page={page}
        totalPages={pagination.totalPages ?? pagination.total_pages}
        total={pagination.total}
        onPage={setPage}
      />


    </>
  )
}

/**
 * My Listings tab — only the authenticated user's own auctions, all statuses.
 */
function MyListingsTab() {
  const [page,         setPage]         = useState(1)
  const [statusFilter, setStatusFilter] = useState('')

  const { data: meData } = useSWR('/api/auth/me', fetcher)
  const me = meData?.data

  const params = new URLSearchParams({ page, limit: 20 })
  if (me?.id) params.set('created_by', me.id)
  if (statusFilter) params.set('status', statusFilter)

  const { data, isLoading } = useSWR(
    me ? `/api/auctions?${params}` : null,
    fetcher,
    { refreshInterval: 30_000 }
  )

  const auctions   = data?.data       ?? []
  const pagination = data?.pagination ?? {}

  return (
    <>
      {/* Controls */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-[var(--muted-foreground)]">
          {pagination.total != null ? `${pagination.total} listing${pagination.total !== 1 ? 's' : ''}` : ''}
        </p>
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="text-xs bg-[var(--surface)] border border-[var(--border)] rounded px-2.5 py-1.5 text-[var(--muted-foreground)] focus:outline-none focus:ring-1 focus:ring-[var(--ring)]"
        >
          <option value="">All statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="ACTIVE">Active</option>
          <option value="CLOSED">Closed</option>
          <option value="RESTARTING">Restarting</option>
        </select>
      </div>

      <AuctionTable
        auctions={auctions}
        isLoading={!me || isLoading}
        emptyMessage="You have not created any listings yet."
      />

      <Pagination
        page={page}
        totalPages={pagination.totalPages ?? pagination.total_pages}
        total={pagination.total}
        onPage={setPage}
      />
    </>
  )
}

/**
 * Auctions page — tabbed view with All Auctions and My Listings.
 */
export default function AuctionsPage() {
  const [tab, setTab] = useState('all')

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground text-balance">Auctions</h1>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--border)] mb-6">
        {[
          { id: 'all',     label: 'All Auctions' },
          { id: 'mine',    label: 'My Listings'  },
        ].map(({ id, label }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition ${
              tab === id
                ? 'border-[var(--brand)] text-[var(--brand)]'
                : 'border-transparent text-[var(--muted-foreground)] hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'all'
        ? <AllAuctionsTab />
        : <MyListingsTab />
      }
    </div>
  )
}
