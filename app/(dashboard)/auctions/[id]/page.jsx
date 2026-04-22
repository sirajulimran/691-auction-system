'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import useSWR from 'swr'

const fetcher = (url) => fetch(url).then((r) => r.json())

/**
 * Relative time helper — e.g. "just now", "2m ago".
 * @param {string|Date} ts
 */
function relativeTime(ts) {
  const diff = Date.now() - new Date(ts).getTime()
  if (diff < 5_000)  return 'just now'
  if (diff < 60_000) return `${Math.floor(diff / 1_000)}s ago`
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  return new Date(ts).toLocaleTimeString()
}

/**
 * Live countdown component — ticks every second.
 * Calls onExpire once when the timer first reaches zero so the parent can
 * switch the status badge to "CLOSING" without waiting for the next SWR poll.
 *
 * @param {{ closeAt: string, onExpire?: () => void }} props
 */
function Countdown({ closeAt, onExpire }) {
  const [, setTick]  = useState(0)
  const firedRef     = useRef(false)

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1_000)
    return () => clearInterval(id)
  }, [])

  const diff = new Date(closeAt) - Date.now()

  if (diff <= 0) {
    // Fire the callback exactly once
    if (!firedRef.current && onExpire) {
      firedRef.current = true
      // Defer so we don't trigger a state update during render
      setTimeout(onExpire, 0)
    }
    return <span className="text-amber-400 font-mono font-semibold">Closing...</span>
  }

  const h = Math.floor(diff / 3_600_000)
  const m = Math.floor((diff % 3_600_000) / 60_000)
  const s = Math.floor((diff % 60_000) / 1_000)
  const urgent = diff < 60_000 // last 60 seconds

  return (
    <span className={`font-mono tabular-nums text-3xl font-bold ${urgent ? 'text-amber-400' : 'text-[var(--brand)]'}`}>
      {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}
    </span>
  )
}

/**
 * Auction detail page.
 * Subscribes to Pusher CHANNELS.AUCTION(id) for real-time bid and status events.
 * Authenticated users can place bids. Public view is read-only.
 *
 * @component
 */
export default function AuctionDetailPage() {
  const { id } = useParams()

  // Auction data
  const { data: auctionData, mutate: mutateAuction } = useSWR(`/api/auctions/${id}`, fetcher)
  const auction = auctionData?.data

  // Bids data
  const [bidsPage, setBidsPage] = useState(1)
  const { data: bidsData, mutate: mutateBids } = useSWR(
    `/api/auctions/${id}/bids?page=${bidsPage}&limit=10`,
    fetcher,
    { refreshInterval: 0 }
  )
  // API returns { data: [...], pagination: {...} } — flat, not { data: { rows } }
  const bids       = bidsData?.data ?? []
  const bidsPaging = bidsData?.pagination ?? {}

  // Current user
  const { data: meData } = useSWR('/api/auth/me', fetcher)
  const me = meData?.data

  // Tracks when the client-side countdown reaches zero — used to flip the
  // status badge to "CLOSING" before the next SWR poll confirms the close.
  const [clientExpired, setClientExpired] = useState(false)

  // Called once by Countdown when the timer hits zero.
  // Fires POST /api/auctions/:id/close — the first client (or cron) to hold
  // the DB row lock wins and processes the auction; all others get 409 and
  // simply wait for the Pusher broadcast that the winner will trigger.
  // Either way we mutate SWR so the UI catches up quickly.
  const handleAuctionExpired = useCallback(async () => {
    setClientExpired(true)
    try {
      await fetch(`/api/auctions/${id}/close`, { method: 'POST' })
      // Whether we won (200) or lost the lock race (409), mutate SWR so the
      // UI reflects the latest server state without waiting for the next poll.
    } catch (_err) {
      // Network error — cron will handle it; nothing to do here.
    } finally {
      mutateAuctionRef.current()
      mutateBidsRef.current()
    }
  }, [id])

  // Real-time state
  const [livePrice,   setLivePrice]   = useState(null)
  const [liveBids,    setLiveBids]    = useState([])   // Pusher-pushed bids, newest first
  const [banner,      setBanner]      = useState(null) // { type: 'closed'|'restarted', message }
  const [liveCloseAt, setLiveCloseAt] = useState(null)
  const liveFeedRef = useRef(null)                     // scroll anchor for live feed
  const pusherRef      = useRef(null)
  const channelRef     = useRef(null)
  // Stable refs for SWR mutate functions so the Pusher useEffect never
  // re-runs due to mutate reference changes — which would disconnect and
  // reconnect Pusher on every render, dropping real-time events.
  const mutateAuctionRef = useRef(mutateAuction)
  const mutateBidsRef    = useRef(mutateBids)
  useEffect(() => { mutateAuctionRef.current = mutateAuction }, [mutateAuction])
  useEffect(() => { mutateBidsRef.current    = mutateBids    }, [mutateBids])

  // Bid form
  const [amount,    setAmount]    = useState('')
  const [bidError,  setBidError]  = useState('')
  const [bidSuccess,setBidSuccess]= useState('')
  const [bidLoading,setBidLoading]= useState(false)

  // Init Pusher
  useEffect(() => {
    if (!id) return
    const key     = process.env.NEXT_PUBLIC_PUSHER_KEY
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER
    if (!key || !cluster) return

    import('pusher-js').then(({ default: Pusher }) => {
      const pusher = new Pusher(key, {
        cluster,
        channelAuthorization: {
          endpoint: '/api/pusher/auth',
          transport: 'ajax',
        },
      })
      pusherRef.current = pusher

      const channel = pusher.subscribe(`private-auction-${id}`)
      channelRef.current = channel

      channel.bind('bid:placed', (d) => {
        setLivePrice(d.newCurrentPrice)
        setLiveBids((prev) => {
          const newId = d.bidId ?? `live-${Date.now()}`
          if (prev.some((b) => b.id === newId)) return prev
          return [
            {
              id:          newId,
              bidder_id:   d.bidderId,
              bidder_name: d.bidderName ?? 'Anonymous',
              amount:      d.amount ?? d.newCurrentPrice,
              placed_at:   d.placedAt ?? new Date().toISOString(),
            },
            ...prev,
          ]
        })
        mutateBidsRef.current()
      })

      channel.bind('auction:closed', () => {
        setBanner({ type: 'closed', message: 'This auction has closed. A winner has been selected.' })
        mutateAuctionRef.current()
      })

      channel.bind('auction:restarted', (d) => {
        if (d.newCloseAt) setLiveCloseAt(d.newCloseAt)
        setClientExpired(false) // new close time — reset the expiry badge
        setBanner({ type: 'restarted', message: 'Auction extended — no bids were placed. Bidding is open again.' })
        mutateAuctionRef.current()
      })

      function handleVisibilityChange() {
        if (document.visibilityState === 'visible') {
          if (pusherRef.current?.connection?.state !== 'connected') {
            pusherRef.current?.connection?.connect()
          }
          mutateBidsRef.current()
          mutateAuctionRef.current()
        }
      }

      document.addEventListener('visibilitychange', handleVisibilityChange)

      // Cleanup
      return () => {
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        channelRef.current?.unbind_all()
        pusherRef.current?.unsubscribe(`private-auction-${id}`)
        pusherRef.current?.disconnect()
      }
    })
  // Only re-run when the auction id changes. mutateAuction/mutateBids are
  // accessed via stable refs so they never trigger a reconnect.
  }, [id])

  async function handleBid(e) {
    e.preventDefault()
    setBidError('')
    setBidSuccess('')
    const parsed = parseFloat(amount)
    if (!amount || isNaN(parsed) || parsed <= 0) {
      setBidError('Enter a valid bid amount.')
      return
    }
    setBidLoading(true)
    try {
      const res  = await fetch(`/api/auctions/${id}/bids`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ amount: parsed }),
      })
      const data = await res.json()
      if (!res.ok) { setBidError(data.message || 'Bid failed.'); return }
      setBidSuccess('Bid placed successfully!')
      setAmount('')
      mutateBids()
      mutateAuction()
    } catch {
      setBidError('Network error. Please try again.')
    } finally {
      setBidLoading(false)
    }
  }

  const currentPrice = livePrice ?? Number(auction?.current_price ?? auction?.starting_price ?? 0)
  const effectiveCloseAt = liveCloseAt ?? auction?.close_at
  const isActive = auction?.status === 'ACTIVE'
  const isSelf   = me && auction && me.id === auction.created_by

  // Once the SWR list confirms a bid (it appears in the API response), remove
  // it from liveBids so it naturally falls into the "earlier bids" section.
  // This prevents liveBids from growing forever and blocking all SWR bids.
  const swrBidIds = new Set(bids.map((b) => b.id))
  const pendingLiveBids = liveBids.filter((b) => !swrBidIds.has(b.id))
  // SWR bids that are NOT already shown as a pending live bid
  const earlierBids = bids.filter((b) => !new Set(pendingLiveBids.map((l) => l.id)).has(b.id))

  if (!auction) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="animate-pulse space-y-4">
          <div className="h-7 w-1/2 rounded bg-[var(--accent)]" />
          <div className="h-4 w-1/3 rounded bg-[var(--accent)]" />
          <div className="h-32 rounded bg-[var(--accent)]" />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">

      {/* Back */}
      <Link href="/auctions" className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition">
        <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" clipRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" />
        </svg>
        All auctions
      </Link>

      {/* Banner */}
      {banner && (
        <div role="alert" className={`rounded-xl border px-4 py-3 text-sm font-medium ${
          banner.type === 'closed'
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
            : 'border-[var(--brand)]/30 bg-[var(--brand-glow)] text-[var(--brand)]'
        }`}>
          {banner.message}
        </div>
      )}

      {/* Main card */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">

        {/* Info */}
        <div className="md:col-span-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden space-y-4">
          {/* Item image */}
          {auction.image_url && (
            <div className="w-full" style={{ aspectRatio: '16/9' }}>
              <img
                src={auction.image_url}
                alt={auction.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <h1 className="text-xl font-bold text-foreground text-pretty leading-snug">{auction.title}</h1>
            {(() => {
              // Derive a display status that reacts to client-side expiry
              // before the next SWR poll confirms the server-side close.
              const displayStatus =
                auction.status === 'ACTIVE' && clientExpired ? 'CLOSING' : auction.status

              const cls =
                displayStatus === 'ACTIVE'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : displayStatus === 'CLOSING' || displayStatus === 'RESTARTING'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse'
                  : displayStatus === 'SCHEDULED'
                  ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                  : 'bg-[var(--accent)] text-[var(--muted-foreground)] border-[var(--border)]'

              return (
                <span className={`shrink-0 text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cls}`}>
                  {displayStatus}
                </span>
              )
            })()}
          </div>

          {auction.description && (
            <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">{auction.description}</p>
          )}

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wide mb-1">Starting price</p>
              <p className="text-sm font-mono text-foreground">
                ${Number(auction.starting_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wide mb-1">Current price</p>
              <p className="text-xl font-bold font-mono text-foreground">
                ${currentPrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          {effectiveCloseAt && !clientExpired && auction.status !== 'CLOSED' && (
            <div>
              <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wide mb-1">Time remaining</p>
              <Countdown
                closeAt={effectiveCloseAt}
                onExpire={handleAuctionExpired}
              />
            </div>
          )}

          {auction.status === 'SCHEDULED' && auction.scheduled_start_at && (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-4 py-3">
              <p className="text-xs text-amber-400/70 uppercase tracking-widest font-semibold mb-0.5">Starts at</p>
              <p className="text-sm font-semibold text-amber-400">
                {new Date(auction.scheduled_start_at).toLocaleString(undefined, {
                  dateStyle: 'medium', timeStyle: 'short',
                })}
              </p>
            </div>
          )}
          </div>{/* end inner p-6 */}
        </div>

        {/* Bid panel */}
        <div className="md:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col">
          <h2 className="text-sm font-semibold text-foreground mb-4">Place a bid</h2>

          {!me ? (
            <p className="text-sm text-[var(--muted-foreground)]">
              <Link href="/login" className="text-[var(--brand)] hover:underline">Sign in</Link> to place a bid.
            </p>
          ) : auction.status === 'CLOSED' ? (
            <div className="flex-1 flex flex-col gap-3">
              {auction.winner_id ? (
                <>
                  <div className={`rounded-lg px-4 py-3 border ${
                    me.id === auction.winner_id
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : 'bg-[var(--accent)] border-[var(--border)]'
                  }`}>
                    <p className="text-[10px] uppercase tracking-widest font-semibold text-[var(--muted-foreground)] mb-1">Winner</p>
                    <p className="text-base font-bold text-foreground">
                      {me.id === auction.winner_id ? 'You won this auction!' : (auction.winner_name ?? 'A bidder')}
                    </p>
                    <p className="text-2xl font-mono font-bold text-emerald-400 mt-1">
                      ${Number(auction.current_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  {me.id === auction.winner_id && (
                    <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                      Congratulations! A confirmation email has been sent to you.
                    </p>
                  )}
                </>
              ) : (
                <p className="text-sm text-[var(--muted-foreground)]">This auction closed with no bids.</p>
              )}
            </div>
          ) : !isActive ? (
            <p className="text-sm text-[var(--muted-foreground)]">This auction is not accepting bids.</p>
          ) : isSelf ? (
            <p className="text-sm text-[var(--muted-foreground)]">You cannot bid on your own auction.</p>
          ) : (
            <form onSubmit={handleBid} noValidate className="space-y-3 flex-1 flex flex-col">
              <div className="space-y-1.5">
                <label htmlFor="bid-amount" className="block text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">
                  Your bid (must exceed ${currentPrice.toFixed(2)})
                </label>
                <div className="flex items-center gap-0">
                  <span className="px-3 py-2 rounded-l-lg border border-r-0 border-[var(--border)] bg-[var(--accent)] text-sm text-[var(--muted-foreground)]">$</span>
                  <input
                    id="bid-amount"
                    type="number"
                    step="0.01"
                    min={(currentPrice + 0.01).toFixed(2)}
                    value={amount}
                    onChange={(e) => { setAmount(e.target.value); setBidError(''); setBidSuccess('') }}
                    placeholder={(currentPrice + 1).toFixed(2)}
                    aria-invalid={!!bidError}
                    className="flex-1 rounded-r-lg border border-[var(--border)] bg-background px-3 py-2 text-sm text-foreground placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)] transition"
                  />
                </div>
                {bidError   && <p role="alert" className="text-xs text-red-400">{bidError}</p>}
                {bidSuccess  && <p role="status" className="text-xs text-emerald-400">{bidSuccess}</p>}
              </div>

              <button
                type="submit"
                disabled={bidLoading}
                className="mt-auto w-full rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--brand-dim)] disabled:opacity-50 transition"
              >
                {bidLoading ? 'Placing bid...' : 'Place bid'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Live bids (while auction is ACTIVE) vs Bid history (when closed) */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--border)]">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            {isActive ? (
              <>
                {/* Pulsing live indicator */}
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                Live bids
              </>
            ) : (
              'Bid history'
            )}
          </h2>
          {isActive && pendingLiveBids.length > 0 && (
            <span className="text-[10px] font-mono text-[var(--muted-foreground)] bg-[var(--accent)] px-2 py-0.5 rounded-full border border-[var(--border)]">
              {pendingLiveBids.length} live event{pendingLiveBids.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* CLOSED: winner callout pinned above the bid history */}
        {!isActive && auction.status === 'CLOSED' && auction.winner_id && (
          <div className="flex items-center justify-between px-5 py-4 bg-emerald-500/10 border-b border-emerald-500/20">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-500/30 shrink-0">
                <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" className="text-emerald-400" aria-hidden="true">
                  <path fillRule="evenodd" clipRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
                </svg>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest font-semibold text-emerald-500/70 leading-none mb-0.5">Winning bid</p>
                <p className="text-sm font-semibold text-foreground">
                  {me?.id === auction.winner_id ? 'You' : (auction.winner_name ?? 'Winner')}
                </p>
              </div>
            </div>
            <p className="font-mono font-bold text-emerald-400 text-lg">
              ${Number(auction.current_price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </p>
          </div>
        )}

        {/* ACTIVE: live Pusher feed on top, then SWR history below */}
        {isActive ? (
          <div>
            {/* Live feed — Pusher events not yet confirmed by SWR */}
            {pendingLiveBids.length > 0 && (
              <div ref={liveFeedRef} className="divide-y divide-[var(--border)] border-b border-[var(--border)]">
                {pendingLiveBids.map((bid) => {
                  const isYours = me && bid.bidder_id === me.id
                  return (
                    <div
                      key={bid.id}
                      className={`flex items-center justify-between px-5 py-3 animate-in fade-in slide-in-from-top-1 duration-300 ${isYours ? 'bg-[var(--brand-glow)]' : 'bg-emerald-500/5'}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {isYours ? 'You' : bid.bidder_name}
                        </span>
                        {isYours ? (
                          <span className="text-[10px] font-semibold text-[var(--brand)] bg-[var(--brand)]/10 border border-[var(--brand)]/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                            Your bid
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                            Live
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-bold text-foreground text-sm">
                          ${Number(bid.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-[10px] text-[var(--muted-foreground)] tabular-nums">
                          {relativeTime(bid.placed_at)}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* SWR history — bids from API minus those already shown live */}
            {earlierBids.length === 0 && pendingLiveBids.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)] px-5 py-8 text-center">
                No bids yet — be the first!
              </p>
            ) : earlierBids.length > 0 ? (
              <>
                {pendingLiveBids.length > 0 && (
                  <p className="px-5 py-2 text-[10px] font-medium text-[var(--muted-foreground)] uppercase tracking-widest border-b border-[var(--border)] bg-[var(--accent)]">
                    Earlier bids
                  </p>
                )}
                <table className="w-full text-sm" role="table">
                  <thead>
                    <tr className="border-b border-[var(--border)]">
                      <th scope="col" className="px-5 py-2.5 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Bidder</th>
                      <th scope="col" className="px-5 py-2.5 text-right text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Amount</th>
                      <th scope="col" className="px-5 py-2.5 text-right text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earlierBids.map((bid) => {
                      const isYours = me && bid.bidder_id === me.id
                      return (
                        <tr key={bid.id} className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-hover)] transition">
                          <td className="px-5 py-3 text-foreground">
                            {isYours ? 'You' : (bid.bidder_name ?? 'Anonymous')}
                            {isYours && (
                              <span className="ml-2 text-[10px] font-semibold text-[var(--brand)] bg-[var(--brand)]/10 border border-[var(--brand)]/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                                You
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-semibold text-foreground">
                            ${Number(bid.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-5 py-3 text-right text-[var(--muted-foreground)] tabular-nums text-xs">
                            {new Date(bid.placed_at).toLocaleTimeString()}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </>
            ) : null}
          </div>
        ) : (
          /* CLOSED: full paginated bid history from SWR */
          <>
            {bids.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)] px-5 py-8 text-center">No bids were placed.</p>
            ) : (
              <table className="w-full text-sm" role="table">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th scope="col" className="px-5 py-3 text-left text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Bidder</th>
                    <th scope="col" className="px-5 py-3 text-right text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Amount</th>
                    <th scope="col" className="px-5 py-3 text-right text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {bids.map((bid) => {
                    const isWinner = bid.status === 'WINNER'
                    const isYours  = me && bid.bidder_id === me.id
                    return (
                      <tr key={bid.id} className={`border-b border-[var(--border)] last:border-0 transition ${
                        isWinner ? 'bg-emerald-500/5 hover:bg-emerald-500/10' : 'hover:bg-[var(--surface-hover)]'
                      }`}>
                        <td className="px-5 py-3 text-foreground font-medium">
                          {isYours ? 'You' : (bid.bidder_name ?? 'Anonymous')}
                          {isWinner && (
                            <span className="ml-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-full">
                              Winner
                            </span>
                          )}
                          {!isWinner && isYours && (
                            <span className="ml-2 text-[10px] font-semibold text-[var(--brand)] bg-[var(--brand)]/10 border border-[var(--brand)]/20 px-1.5 py-0.5 rounded-full uppercase tracking-wider">
                              You
                            </span>
                          )}
                        </td>
                        <td className={`px-5 py-3 text-right font-mono font-semibold ${isWinner ? 'text-emerald-400' : 'text-foreground'}`}>
                          ${Number(bid.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-5 py-3 text-right text-[var(--muted-foreground)] tabular-nums text-xs">
                          {new Date(bid.placed_at).toLocaleTimeString()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            {(bidsPaging.totalPages ?? bidsPaging.total_pages) > 1 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-[var(--border)]">
                <button onClick={() => setBidsPage((p) => Math.max(1, p - 1))} disabled={bidsPage === 1} className="text-xs text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 transition">Previous</button>
                <span className="text-xs text-[var(--muted-foreground)] font-mono">{bidsPage} / {bidsPaging.totalPages ?? bidsPaging.total_pages}</span>
                <button onClick={() => setBidsPage((p) => Math.min(bidsPaging.totalPages ?? bidsPaging.total_pages, p + 1))} disabled={bidsPage === (bidsPaging.totalPages ?? bidsPaging.total_pages)} className="text-xs text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 transition">Next</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
