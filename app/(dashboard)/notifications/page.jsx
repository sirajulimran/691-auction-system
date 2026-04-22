'use client'

/**
 * /notifications — full in-app notification centre.
 *
 * Features:
 *   • Paginated list of all notifications, newest first.
 *   • Type icons and colour coding per notification type.
 *   • Unread indicator (blue left border + subtle background tint).
 *   • "Mark all as read" action button.
 *   • Pusher real-time: new notifications appear at the top instantly.
 *   • SWR cache shared with NotificationBell so badge updates too.
 *
 * Traces: FR-42, FR-43.
 */

import { useState, useEffect, useCallback } from 'react'
import useSWR from 'swr'
import Link from 'next/link'
import Pusher from 'pusher-js'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const NOTIFICATION_META = {
  NEW_AUCTION:       { label: 'New Auction',  iconPath: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10', color: 'text-blue-400', bg: 'bg-blue-400/10' },
  NEW_BID:           { label: 'New Bid',      iconPath: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z', color: 'text-amber-400', bg: 'bg-amber-400/10' },
  AUCTION_WON:       { label: 'Won',          iconPath: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z', color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
  AUCTION_LOST:      { label: 'Ended',        iconPath: 'M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', color: 'text-[var(--muted-foreground)]', bg: 'bg-[var(--surface-hover)]' },
  AUCTION_RESTARTED: { label: 'Extended',     iconPath: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15', color: 'text-purple-400', bg: 'bg-purple-400/10' },
  AUCTION_ACTIVATED: { label: 'Now Live',     iconPath: 'M13 10V3L4 14h7v7l9-11h-7z', color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
}

const DEFAULT_META = { label: 'Notification', iconPath: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9', color: 'text-[var(--muted-foreground)]', bg: 'bg-[var(--surface-hover)]' }

function getMeta(type) {
  return NOTIFICATION_META[type] ?? DEFAULT_META
}

function formatDate(dateStr) {
  const d = new Date(dateStr)
  const diff = Date.now() - d.getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(diff / 86_400_000)
  if (mins < 1)   return 'just now'
  if (mins < 60)  return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7)   return `${days}d ago`
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

const PAGE_SIZE = 20
const fetcher   = (url) => fetch(url).then((r) => r.json())

// ─── Component ────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const [page, setPage]   = useState(1)
  const [userId, setUserId] = useState(null)

  // Fetch user id once for Pusher subscription
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.data?.id && setUserId(d.data.id))
      .catch(() => null)
  }, [])

  const swrKey = `/api/notifications?page=${page}&limit=${PAGE_SIZE}`
  const { data, mutate, isLoading } = useSWR(swrKey, fetcher, { revalidateOnFocus: true })

  const notifications = data?.data?.notifications ?? []
  const pagination    = data?.data?.pagination    ?? {}
  const unreadCount   = data?.data?.unreadCount   ?? 0

  // ── Pusher — new notifications arrive in real time ───────────────────────
  useEffect(() => {
    if (!userId) return
    const pusherKey     = process.env.NEXT_PUBLIC_PUSHER_KEY
    const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER
    if (!pusherKey || !pusherCluster) return

    const client  = new Pusher(pusherKey, {
      cluster:       pusherCluster,
      authEndpoint:  '/api/pusher/auth',
      authTransport: 'ajax',
      auth:          { headers: {} },
    })

    const channel = client.subscribe(`private-user-${userId}`)
    channel.bind('notification:created', ({ notification }) => {
      mutate((cur) => {
        if (!cur?.data) return cur
        const existing = cur.data.notifications ?? []
        return {
          ...cur,
          data: {
            ...cur.data,
            notifications: [notification, ...existing],
            unreadCount:   (cur.data.unreadCount ?? 0) + 1,
          },
        }
      }, { revalidate: false })
    })

    return () => {
      channel.unbind_all()
      client.unsubscribe(`private-user-${userId}`)
      client.disconnect()
    }
  }, [userId, mutate])

  // ── Mark all read ─────────────────────────────────────────────────────────
  const handleMarkAllRead = useCallback(async () => {
    mutate((cur) => {
      if (!cur?.data) return cur
      return {
        ...cur,
        data: {
          ...cur.data,
          unreadCount:   0,
          notifications: (cur.data.notifications ?? []).map((n) => ({ ...n, is_read: true })),
        },
      }
    }, { revalidate: false })

    await fetch('/api/notifications/read', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ all: true }),
    }).catch(() => null)
  }, [mutate])

  // ── Mark single read ──────────────────────────────────────────────────────
  const handleMarkRead = useCallback(async (id) => {
    mutate((cur) => {
      if (!cur?.data) return cur
      const updated = (cur.data.notifications ?? []).map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      )
      const newUnread = updated.filter((n) => !n.is_read).length
      return { ...cur, data: { ...cur.data, notifications: updated, unreadCount: newUnread } }
    }, { revalidate: false })

    await fetch('/api/notifications/read', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id }),
    }).catch(() => null)
  }, [mutate])

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-8">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground text-balance">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
              {unreadCount} unread
            </p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            className="text-sm text-[var(--brand)] hover:underline"
          >
            Mark all as read
          </button>
        )}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-[var(--surface)] animate-pulse border border-[var(--border)]" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-14 h-14 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[var(--muted-foreground)]" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
          </div>
          <p className="text-foreground font-semibold">No notifications yet</p>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">
            {"You'll be notified about bids, auctions, and results here."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((n) => {
            const meta    = getMeta(n.type)
            const isUnread = !n.is_read
            const Inner   = (
              <>
                {/* Unread indicator */}
                {isUnread && (
                  <span className="absolute left-0 top-0 bottom-0 w-[3px] rounded-l-xl bg-[var(--brand)]" aria-hidden="true" />
                )}

                {/* Icon */}
                <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${meta.bg}`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={meta.color} aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d={meta.iconPath} />
                  </svg>
                </span>

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm font-semibold line-clamp-1 ${isUnread ? 'text-foreground' : 'text-[var(--muted-foreground)]'}`}>
                      {n.title}
                    </p>
                    <span className="shrink-0 text-[11px] text-[var(--muted-foreground)]/60 whitespace-nowrap mt-0.5">
                      {formatDate(n.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--muted-foreground)] mt-0.5 leading-relaxed line-clamp-2">
                    {n.body}
                  </p>
                  <span className={`inline-block mt-1.5 text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded ${meta.bg} ${meta.color}`}>
                    {meta.label}
                  </span>
                </div>

                {/* Mark read dot button */}
                {isUnread && (
                  <button
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleMarkRead(n.id) }}
                    title="Mark as read"
                    aria-label="Mark as read"
                    className="shrink-0 mt-1 w-5 h-5 rounded-full bg-[var(--brand)] hover:bg-[var(--brand)]/80 transition"
                  />
                )}
              </>
            )

            return (
              <li key={n.id} className="relative">
                {n.auction_id ? (
                  <Link
                    href={`/auctions/${n.auction_id}`}
                    className={`relative flex items-start gap-3 p-4 rounded-xl border border-[var(--border)] transition hover:border-[var(--brand)]/40 hover:bg-[var(--surface-hover)] overflow-hidden ${isUnread ? 'bg-[var(--brand-glow)]/20' : 'bg-[var(--surface)]'}`}
                  >
                    {Inner}
                  </Link>
                ) : (
                  <div className={`relative flex items-start gap-3 p-4 rounded-xl border border-[var(--border)] overflow-hidden ${isUnread ? 'bg-[var(--brand-glow)]/20' : 'bg-[var(--surface)]'}`}>
                    {Inner}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-8">
          <button
            disabled={!pagination.hasPrev}
            onClick={() => setPage((p) => p - 1)}
            className="px-4 py-2 text-sm rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Previous
          </button>
          <span className="text-sm text-[var(--muted-foreground)]">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            disabled={!pagination.hasNext}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 text-sm rounded-lg border border-[var(--border)] text-[var(--muted-foreground)] hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}
