'use client'

import { useEffect, useState, useCallback } from 'react'

/**
 * Backoffice users management page.
 *
 * Displays a paginated table of all users with name, email, role
 * badge, active status, and join date. Admins can toggle a user's
 * is_active field via PATCH /api/admin/users/:id.
 *
 * @returns {JSX.Element}
 */
export default function BackofficeUsersPage() {
  const [users,   setUsers]   = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(null)

  const loadUsers = useCallback(async (page = 1) => {
    setLoading(true)
    try {
      const res  = await fetch(`/api/admin/users?page=${page}&limit=20`)
      const body = await res.json()
      setUsers(body?.data?.rows ?? [])
      setPagination(body?.data?.pagination ?? { total: 0, page: 1, limit: 20, totalPages: 1 })
    } catch {
      setUsers([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadUsers(1) }, [loadUsers])

  async function toggleActive(user) {
    setToggling(user.id)
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !user.is_active }),
      })
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, is_active: !u.is_active } : u))
      }
    } catch {}
    finally { setToggling(null) }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground tracking-tight">Users</h1>
        <p className="text-sm text-[var(--muted-foreground)] mt-0.5">
          {pagination.total} total registered users.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-[var(--surface)] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-6 rounded bg-[var(--accent)] animate-pulse" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--muted-foreground)]">
            No users found. Run migrations and register your first user.
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-[var(--surface)]">
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Name</th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Email</th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Role</th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Status</th>
                  <th className="text-left px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Joined</th>
                  <th className="text-right px-4 py-3 text-xs text-[var(--muted-foreground)] font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-border last:border-0 hover:bg-[var(--surface-hover)] transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{user.name}</td>
                    <td className="px-4 py-3 text-[var(--muted-foreground)] font-mono text-xs">{user.email}</td>
                    <td className="px-4 py-3">
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="px-4 py-3">
                      <ActiveBadge active={user.is_active} />
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--muted-foreground)] font-mono">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => toggleActive(user)}
                        disabled={toggling === user.id}
                        className={[
                          'text-xs px-2.5 py-1 rounded border transition-colors font-medium',
                          user.is_active
                            ? 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                            : 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10',
                          toggling === user.id ? 'opacity-50 cursor-not-allowed' : '',
                        ].join(' ')}
                      >
                        {toggling === user.id ? '...' : user.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                <span className="text-xs text-[var(--muted-foreground)]">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => loadUsers(pagination.page - 1)}
                    disabled={pagination.page <= 1}
                    className="text-xs px-3 py-1.5 rounded border border-border text-[var(--muted-foreground)] hover:bg-[var(--accent)] disabled:opacity-40 transition-colors"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => loadUsers(pagination.page + 1)}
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

function RoleBadge({ role }) {
  return role === 'admin'
    ? <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[var(--brand-glow)] text-[var(--brand)] border border-[var(--brand)]/20">admin</span>
    : <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">user</span>
}

function ActiveBadge({ active }) {
  return active
    ? <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">active</span>
    : <span className="inline-flex px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">inactive</span>
}
