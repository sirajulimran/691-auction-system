'use client'

/**
 * NotificationBell
 *
 * Facebook-style bell icon with unread badge. Renders a dropdown with the
 * 5 most recent notifications and a "View all" link to /notifications.
 *
 * Data strategy — same SWR + Pusher pattern used by the bid history feed:
 *   • SWR fetches GET /api/notifications?limit=5 on mount and on window focus.
 *   • Pusher private-user-{userId} channel listens for notification:created
 *     and prepends the new notification via SWR mutate — zero-latency updates.
 *   • Marking read hits POST /api/notifications/read then mutates the cache.
 *
 * Traces: FR-41, FR-42, FR-43.
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import useSWR from 'swr'
import Link from 'next/link'
import Pusher from 'pusher-js'

// ─── Constants ────────────────────────────────────────────────────────────────

const NOTIFICATION_ICONS = {
  NEW_AUCTION:       { path: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10', color: 'text-blue-400' },
  NEW_BID:           { path: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z', color: 'text-amber-400' },
  AUCTION_WON:       { path: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z', color: 'text-emerald-400' },
  AUCTION_LOST:      { path: 'M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', color: 'text-[var(--muted-foreground)]' },
  AUCTION_RESTARTED: { path: 'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15', color: 'text-purple-400' },
  AUCTION_ACTIVATED: { path: 'M13 10V3L4 14h7v7l9-11h-7z', color: 'text-emerald-400' },
}

const DEFAULT_ICON = { path: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9', color: 'text-[var(--muted-foreground)]' }

function getIcon(type) {
  return NOTIFICATION_ICONS[type] ?? DEFAULT_ICON
}

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins  = Math.floor(diff / 60_000)
  const hours = Math.floor(diff / 3_600_000)
  const days  = Math.floor(diff / 86_400_000)
  if (mins < 1)  return 'just now'
  if (mins < 60) return `${mins}m ago`
  if (hours < 24) return `${hours}h ago`
  return `${days}d ago`
}

const fetcher = (url) => fetch(url).then((r) => r.json())

// ─── Component ────────────────────────────────────────────────────────────────

export default function NotificationBell({ userId }) {
  const [open, setOpen]           = useState(false)
  const dropdownRef               = useRef(null)

  const { data, mutate } = useSWR(
    userId ? '/api/notifications?limit=5' : null,
    fetcher,
    { revalidateOnFocus: true, refreshInterval: 0 }
  )

  const notifications = data?.data?.notifications ?? []
  const unreadCount   = data?.data?.unreadCount   ?? 0

  // ── Pusher real-time subscription ────────────────────────────────────────
  useEffect(() => {
    if (!userId) return

    const pusherKey     = process.env.NEXT_PUBLIC_PUSHER_KEY
    const pusherCluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER
    if (!pusherKey || !pusherCluster) return

    const pusherClient = new Pusher(pusherKey, {
      cluster:         pusherCluster,
      authEndpoint:    '/api/pusher/auth',
      authTransport:   'ajax',
      auth:            { headers: {} },
    })

    const channel = pusherClient.subscribe(`private-user-${userId}`)

    channel.bind('notification:created', ({ notification }) => {
      // Prepend the new notification and increment unread count — no refetch needed.
      mutate((cur) => {
        if (!cur?.data) return cur
        const existing = cur.data.notifications ?? []
        return {
          ...cur,
          data: {
            ...cur.data,
            notifications: [notification, ...existing].slice(0, 5),
            unreadCount:   (cur.data.unreadCount ?? 0) + 1,
          },
        }
      }, { revalidate: false })
    })

    return () => {
      channel.unbind_all()
      pusherClient.unsubscribe(`private-user-${userId}`)
      pusherClient.disconnect()
    }
  }, [userId, mutate])

  // ── Close dropdown on outside click ──────────────────────────────────────
  useEffect(() => {
    function handleClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  // ── Mark all read when dropdown opens ────────────────────────────────────
  const handleOpen = useCallback(async () => {
    const next = !open
    setOpen(next)

    if (next && unreadCount > 0) {
      // Optimistic update
      mutate((cur) => {
        if (!cur?.data) return cur
        return {
          ...cur,
          data: {
            ...cur.data,
            unreadCount: 0,
            notifications: (cur.data.notifications ?? []).map((n) => ({ ...n, is_read: true })),
          },
        }
      }, { revalidate: false })

      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      }).catch(() => null)
    }
  }, [open, unreadCount, mutate])

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell button */}
      <button
        onClick={handleOpen}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        className="relative flex items-center justify-center w-9 h-9 rounded-lg text-[var(--muted-foreground)] hover:text-foreground hover:bg-[var(--surface-hover)] transition"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
        </svg>

        {/* Unread badge */}
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-[var(--brand)] text-[var(--primary-foreground)] text-[10px] font-bold leading-none px-1"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl z-50 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)]">
            <span className="text-sm font-semibold text-foreground">Notifications</span>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs text-[var(--brand)] hover:underline"
            >
              View all
            </Link>
          </div>

          {/* List */}
          {notifications.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[var(--muted-foreground)]">
              No notifications yet
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)] max-h-[360px] overflow-y-auto">
              {notifications.map((n) => {
                const icon = getIcon(n.type)
                return (
                  <li key={n.id}>
                    {n.auction_id ? (
                      <Link
                        href={`/auctions/${n.auction_id}`}
                        onClick={() => setOpen(false)}
                        className={`flex items-start gap-3 px-4 py-3 hover:bg-[var(--surface-hover)] transition ${!n.is_read ? 'bg-[var(--brand-glow)]/30' : ''}`}
                      >
                        <NotifIcon icon={icon} />
                        <NotifContent n={n} />
                      </Link>
                    ) : (
                      <div className={`flex items-start gap-3 px-4 py-3 ${!n.is_read ? 'bg-[var(--brand-glow)]/30' : ''}`}>
                        <NotifIcon icon={icon} />
                        <NotifContent n={n} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2.5 border-t border-[var(--border)]">
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="block text-center text-xs text-[var(--muted-foreground)] hover:text-foreground transition"
              >
                See all notifications
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function NotifIcon({ icon }) {
  return (
    <span className={`mt-0.5 shrink-0 ${icon.color}`} aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path strokeLinecap="round" strokeLinejoin="round" d={icon.path} />
      </svg>
    </span>
  )
}

function NotifContent({ n }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold text-foreground line-clamp-1">{n.title}</p>
      <p className="text-xs text-[var(--muted-foreground)] line-clamp-2 mt-0.5 leading-relaxed">{n.body}</p>
      <p className="text-[11px] text-[var(--muted-foreground)]/60 mt-1">{timeAgo(n.created_at)}</p>
    </div>
  )
}
