'use client'

import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

/**
 * Backoffice auction detail page.
 *
 * Shows auction metadata and a paginated table of all bids placed on
 * that auction. Fetches auction from GET /api/auctions/:id and bids
 * from GET /api/auctions/:id/bids.
 *
 * @returns {JSX.Element}
 */
export default function BackofficeAuctionDetailPage() {
  const { id } = useParams()

  const [auction,    setAuction]    = useState(null)
  const [bids,       setBids]       = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 })
  const [loading,    setLoading]    = useState(true)
  const [error,      setError]      = useState(null)

  const loadBids = useCallback(async (page = 1) => {
    if (!id) return
    setLoading(true)
    try {
      const [auctionRes, bidsRes] = await Promise.all([
        fetch(`/api/auctions/${id}`),
        fetch(`/api/auctions/${id}/bids?page=${page}&limit=20`),
      ])

      if (!auctionRes.ok) { setError('Auction not found.'); return }

      const [auctionBody, bidsBody] = await Promise.all([
        auctionRes.json(),
        bidsRes.json(),
      ])

      setAuction(auctionBody?.data ?? auctionBody)
      setBids(bidsBody?.data ?? [])
      setPagination(bidsBody?.pagination ?? { total: 0, page: 1, limit: 20, totalPages: 1 })
    } catch {
      setError('Failed to load auction data.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { loadBids(1) }, [loadBids])

  if (error) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center">
        <p className="text-sm text-[var(--muted-foreground)]">{error}</p>
        <Link href="/backoffice/auctions" className="mt-4 inline-block text-xs text-[var(--muted-foreground)] underline">
          Back to auctions
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Back link */}
      <Link
        href="/backoffice/auctions"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-foreground transition-colors"
      >
        &larr; Back to auctions
      </Link>

      {/* Auction summary */}
      {loading && !auction ? (
        <div className="rounded-lg border border-border bg-[var(--surface)] p-6 space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-4 rounded bg-[var(--accent)] animate-pulse" />
          ))}
        </div>
      ) : auction ? (
        <div className="rounded-lg border border-border bg-[var(--surface)] p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-lg font-semibold text-foreground tracking-tight">{auction.title}</h1>
              {auction.description && (
                <p className="text-sm text-[var(--muted-foreground)] mt-1">{auction.description}</p>
              )}
            </div>
            <StatusBadge status={auction.status} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-border">
            <Stat label="Starting price" value={`$${Number(auction.starting_price).toFixed(2)}`} />
            <Stat label="Current price"  value={`$${Number(auction.current_price).toFixed(2)}`} />
            <Stat label="Total bids"     value={pagination.total} />
            <Stat label="Closes"         value={auction.close_at ? new Date(auction.close_at).toLocaleString() : '—'} />
          </div>
          {auction.winner_id && (
            <p className="text-xs text-emerald-400 pt-1">
              Winner ID: <span className="font-mono">{auction.winner_id}</span>
            </p>
          )}
        </div>
      ) : null}

      {/* Bids table */}
      <div>
        <h2 className="text-sm font-medium text-foreground mb-3">
          Bid History
          <span className="ml-2 text-xs text-[var(--muted-foreground)] font-normal">
            {pagination.total} total bids
          </span>
        </h2>

        <div className="rounded-lg border border-border bg-[var(--surface)] overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-5 rounded bg-[var(--accent)] animate-pulse" />
              ))}
            </div>
          ) : bids.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--muted-foreground)]">
              No bids placed on this auction yet.
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">#</th>
                    <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Bidder</th>
                    <th className="text-right px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Amount</th>
                    <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Placed at</th>
                  </tr>
                </thead>
                <tbody>
                  {bids.map((bid, i) => (
                    <tr
                      key={bid.id}
                      className="border-b border-border last:border-0 hover:bg-[var(--surface-hover)] transition-colors"
                    >
                      <td className="px-4 py-3 text-xs text-[var(--muted-foreground)] font-mono">
                        {(pagination.page - 1) * pagination.limit + i + 1}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground font-mono">
                        {bid.bidder_name ?? bid.bidder_id ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-medium text-foreground">
                        ${Number(bid.amount).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--muted-foreground)] font-mono">
                        {bid.placed_at ? new Date(bid.placed_at).toLocaleString() : '—'}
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
                      onClick={() => loadBids(pagination.page - 1)}
                      disabled={pagination.page <= 1}
                      className="text-xs px-3 py-1.5 rounded border border-border text-[var(--muted-foreground)] hover:bg-[var(--accent)] disabled:opacity-40 transition-colors"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => loadBids(pagination.page + 1)}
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

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-wide">{label}</p>
      <p className="text-sm font-mono font-medium text-foreground mt-0.5">{value}</p>
    </div>
  )
}
