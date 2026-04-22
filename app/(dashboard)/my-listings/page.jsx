'use client'

import { useState } from 'react'
import Link from 'next/link'
import useSWR from 'swr'

const fetcher = (url) => fetch(url).then((r) => r.json())

const STATUS_BADGE = {
  ACTIVE:     { label: 'Live',    cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  CLOSED:     { label: 'Closed',  cls: 'bg-[var(--accent)] text-[var(--muted-foreground)] border-[var(--border)]' },
  RESTARTING: { label: 'Restarting', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
}

/**
 * My Listings page — shows the authenticated user's own auction listings
 * across all statuses with filtering and pagination.
 *
 * @component
 */
export default function MyListingsPage() {
  const [page, setPage] = useState(1)

  const { data: meData } = useSWR('/api/auth/me', fetcher)
  const me = meData?.data

  const params = new URLSearchParams({ page, limit: 10 })
  if (me?.id) params.set('created_by', me.id)

  const { data, isLoading } = useSWR(
    me ? `/api/auctions?${params.toString()}` : null,
    fetcher,
    { refreshInterval: 30_000 }
  )

  const auctions   = data?.data       ?? []
  const pagination = data?.pagination ?? {}

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-foreground">My Listings</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
            All auctions you have created
          </p>
        </div>
        <Link
          href="/auctions"
          className="rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--brand-dim)] transition"
        >
          List new item
        </Link>
      </div>

      {/* Table */}
      {!me || isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 rounded-lg border border-[var(--border)] bg-[var(--surface)] animate-pulse" />
          ))}
        </div>
      ) : auctions.length === 0 ? (
        <div className="text-center py-20 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
          <p className="text-sm text-[var(--muted-foreground)]">You have not created any listings yet.</p>
          <Link
            href="/auctions"
            className="mt-3 inline-block text-sm text-[var(--brand)] hover:opacity-80 transition"
          >
            Create your first listing
          </Link>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--accent)]">
                <th className="text-left px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Item</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden sm:table-cell">Status</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Price</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden md:table-cell">Bids</th>
                <th className="text-right px-5 py-3 text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide hidden lg:table-cell">Listed</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {auctions.map((a) => {
                const badge = STATUS_BADGE[a.status] ?? STATUS_BADGE.CLOSED
                return (
                  <tr key={a.id} className="hover:bg-[var(--surface-hover)] transition">
                    <td className="px-5 py-3.5">
                      <span className="font-medium text-foreground line-clamp-1">{a.title}</span>
                      {a.description && (
                        <span className="block text-xs text-[var(--muted-foreground)] line-clamp-1 mt-0.5">{a.description}</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 hidden sm:table-cell">
                      <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-foreground">
                      ${Number(a.current_price ?? a.starting_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[var(--muted-foreground)] hidden md:table-cell">
                      {a.bid_count ?? 0}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[var(--muted-foreground)] font-mono text-xs hidden lg:table-cell">
                      {new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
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
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {pagination.total_pages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <span className="text-xs text-[var(--muted-foreground)] font-mono">
            {pagination.total} listing{pagination.total !== 1 ? 's' : ''} total
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 transition"
            >
              Previous
            </button>
            <span className="text-sm text-[var(--muted-foreground)] font-mono">
              {page} / {pagination.total_pages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
              disabled={page === pagination.total_pages}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] text-sm text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 transition"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
