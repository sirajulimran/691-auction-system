'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import useSWR from 'swr'

const fetcher = (url) => fetch(url).then((r) => r.json())

/**
 * User profile page.
 * Displays user info, active auctions as seller, active bids as bidder.
 * Includes deregister account flow with BR-03 / BR-04 inline error display.
 *
 * @component
 */
export default function ProfilePage() {
  const router = useRouter()
  const { data: meData } = useSWR('/api/auth/me', fetcher)
  const me = meData?.data

  const { data: myAuctions } = useSWR(me ? `/api/auctions?status=ACTIVE&created_by=${me.id}&limit=5` : null, fetcher)
  const { data: myBids }     = useSWR(me ? `/api/auctions?bidder_id=${me.id}&limit=5` : null, fetcher)

  const [deregLoading, setDeregLoading] = useState(false)
  const [deregError,   setDeregError]   = useState('')
  const [showConfirm,  setShowConfirm]  = useState(false)

  async function handleDeregister() {
    if (!me) return
    setDeregLoading(true)
    setDeregError('')
    try {
      const res  = await fetch(`/api/users/${me.id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) { setDeregError(data.message || 'Deregistration failed.'); return }
      await fetch('/api/auth/logout', { method: 'POST' })
      router.push('/login')
    } catch {
      setDeregError('Network error. Please try again.')
    } finally {
      setDeregLoading(false)
      setShowConfirm(false)
    }
  }

  if (!me) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-10 rounded-lg bg-[var(--surface)] border border-[var(--border)] animate-pulse" />
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-8 space-y-6">

      <h1 className="text-xl font-semibold text-foreground">Profile</h1>

      {/* Info card */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)]">
        {[
          { label: 'Name',        value: me.name },
          { label: 'Email',       value: me.email },
          { label: 'Role',        value: me.role.charAt(0).toUpperCase() + me.role.slice(1) },
          { label: 'Member since', value: new Date(me.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between px-5 py-3">
            <span className="text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">{label}</span>
            <span className="text-sm text-foreground font-mono">{value}</span>
          </div>
        ))}
      </div>

      {/* Active listings */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border)]">
          <h2 className="text-sm font-semibold text-foreground">Your active listings</h2>
        </div>
        {!myAuctions ? (
          <p className="text-sm text-[var(--muted-foreground)] px-5 py-4">Loading...</p>
        ) : (myAuctions.data?.rows ?? []).length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] px-5 py-4">No active listings.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {(myAuctions.data?.rows ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between px-5 py-3">
                <Link href={`/auctions/${a.id}`} className="text-sm text-foreground hover:text-[var(--brand)] transition truncate max-w-xs">
                  {a.title}
                </Link>
                <span className="text-sm font-mono text-[var(--muted-foreground)] shrink-0 ml-4">
                  ${Number(a.current_price ?? a.starting_price).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Active bids */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border)]">
          <h2 className="text-sm font-semibold text-foreground">Your active bids</h2>
        </div>
        {!myBids ? (
          <p className="text-sm text-[var(--muted-foreground)] px-5 py-4">Loading...</p>
        ) : (myBids.data?.rows ?? []).length === 0 ? (
          <p className="text-sm text-[var(--muted-foreground)] px-5 py-4">No active bids.</p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {(myBids.data?.rows ?? []).map((a) => (
              <li key={a.id} className="flex items-center justify-between px-5 py-3">
                <Link href={`/auctions/${a.id}`} className="text-sm text-foreground hover:text-[var(--brand)] transition truncate max-w-xs">
                  {a.title}
                </Link>
                <span className="shrink-0 ml-4 text-[10px] font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                  Active
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Danger zone */}
      <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5 space-y-3">
        <h2 className="text-sm font-semibold text-red-400">Danger zone</h2>
        <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
          Permanently deregisters your account. This is irreversible. You cannot deregister if you have active listings or are the highest bidder on an open auction.
        </p>

        {deregError && (
          <p role="alert" className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{deregError}</p>
        )}

        {!showConfirm ? (
          <button
            onClick={() => setShowConfirm(true)}
            className="rounded-lg border border-red-500/40 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 transition"
          >
            Deregister account
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-red-400 font-medium">Are you absolutely sure?</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirm(false)}
                className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--muted-foreground)] hover:text-foreground transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeregister}
                disabled={deregLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 transition"
              >
                {deregLoading ? 'Deleting...' : 'Yes, delete my account'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
