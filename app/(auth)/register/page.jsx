'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

/**
 * Register page — guest-guarded via middleware.
 * Submits to POST /api/auth/register then auto-logs in.
 * Shows per-field validation errors inline.
 *
 * @component
 */
export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [apiError, setApiError] = useState('')
  const [loading, setLoading]   = useState(false)

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }))
    setApiError('')
  }

  function validate() {
    const errs = {}
    if (!form.name.trim())  errs.name    = 'Name is required.'
    if (!form.email)        errs.email   = 'Email is required.'
    if (form.password.length < 8) errs.password = 'Password must be at least 8 characters.'
    if (form.password !== form.confirm) errs.confirm = 'Passwords do not match.'
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length) { setErrors(errs); return }

    setLoading(true)
    try {
      // Step 1 — register
      const regRes  = await fetch('/api/auth/register', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ name: form.name, email: form.email, password: form.password }),
      })
      const regData = await regRes.json()
      if (!regRes.ok) {
        if (regData.code === 'DUPLICATE_EMAIL') {
          setErrors({ email: 'An account with this email already exists.' })
        } else {
          setApiError(regData.message || 'Registration failed.')
        }
        return
      }

      // Step 2 — auto-login
      const loginRes = await fetch('/api/auth/login', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: form.email, password: form.password }),
      })
      if (!loginRes.ok) { router.push('/login'); return }
      router.push('/auctions')
    } catch {
      setApiError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="mb-8 text-center">
          <span className="text-2xl font-bold tracking-tight text-foreground font-mono">
            Auction<span className="text-[var(--brand)]">Cloud</span>
          </span>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">Create your account</p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
        >
          {apiError && (
            <p role="alert" className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {apiError}
            </p>
          )}

          {[
            { id: 'name',     label: 'Full name',        type: 'text',     auto: 'name',     placeholder: 'Jane Doe' },
            { id: 'email',    label: 'Email',            type: 'email',    auto: 'email',    placeholder: 'you@example.com' },
            { id: 'password', label: 'Password',         type: 'password', auto: 'new-password', placeholder: 'Min. 8 characters' },
            { id: 'confirm',  label: 'Confirm password', type: 'password', auto: 'new-password', placeholder: '••••••••' },
          ].map(({ id, label, type, auto, placeholder }) => (
            <div key={id} className="space-y-1.5">
              <label htmlFor={id} className="block text-xs font-medium text-[var(--muted-foreground)] uppercase tracking-wide">
                {label}
              </label>
              <input
                id={id}
                name={id}
                type={type}
                autoComplete={auto}
                value={form[id]}
                onChange={handleChange}
                placeholder={placeholder}
                aria-invalid={!!errors[id]}
                aria-describedby={errors[id] ? `${id}-error` : undefined}
                className="w-full rounded-lg border border-[var(--border)] bg-background px-3 py-2 text-sm text-foreground placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)] transition"
              />
              {errors[id] && (
                <p id={`${id}-error`} role="alert" className="text-xs text-red-400">{errors[id]}</p>
              )}
            </div>
          ))}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] hover:bg-[var(--brand-dim)] disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-[var(--muted-foreground)]">
          Already have an account?{' '}
          <Link href="/login" className="text-[var(--brand)] hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
