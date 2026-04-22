'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

/**
 * New Auction page.
 * Lets a logged-in user list a new auction item, optionally with an image
 * and an optional scheduled start time.
 *
 * Image flow:
 *   1. User picks a file → immediately uploaded to POST /api/auctions/upload-image
 *   2. Returned public URL is stored in state and sent with the auction payload.
 *
 * Start time flow:
 *   - "Start now" (default) → scheduled_start_at omitted → auction goes ACTIVE immediately.
 *   - "Schedule for later" → datetime-local input → auction is created as SCHEDULED.
 */
export default function NewAuctionPage() {
  const router = useRouter()

  const [title, setTitle]               = useState('')
  const [description, setDescription]   = useState('')
  const [startingPrice, setStartingPrice] = useState('')
  const [startMode, setStartMode]        = useState('now') // 'now' | 'scheduled'
  const [scheduledAt, setScheduledAt]    = useState('')

  // Image state
  const fileInputRef                         = useRef(null)
  const [imagePreview, setImagePreview]       = useState(null)  // data-URL for local preview
  const [imageUrl, setImageUrl]               = useState(null)  // blob URL after upload
  const [imageUploading, setImageUploading]   = useState(false)
  const [imageError, setImageError]           = useState(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError]           = useState(null)

  // ── Image handling ────────────────────────────────────────────────────────

  async function handleImageChange(e) {
    const file = e.target.files?.[0]
    if (!file) return

    // Local preview
    const reader = new FileReader()
    reader.onload = (ev) => setImagePreview(ev.target.result)
    reader.readAsDataURL(file)

    // Upload to Vercel Blob via server route
    setImageUploading(true)
    setImageError(null)
    setImageUrl(null)

    try {
      const fd = new FormData()
      fd.append('image', file)
      const res  = await fetch('/api/auctions/upload-image', { method: 'POST', body: fd })
      const json = await res.json()
      if (!res.ok) {
        setImageError(json?.error?.message ?? 'Upload failed')
        setImagePreview(null)
      } else {
        setImageUrl(json.data.url)
      }
    } catch {
      setImageError('Upload failed — please try again')
      setImagePreview(null)
    } finally {
      setImageUploading(false)
    }
  }

  function removeImage() {
    setImagePreview(null)
    setImageUrl(null)
    setImageError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // ── Submission ────────────────────────────────────────────────────────────

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)

    const price = parseFloat(startingPrice)
    if (!title.trim() || title.trim().length < 3) {
      setError('Title must be at least 3 characters.')
      return
    }
    if (isNaN(price) || price <= 0) {
      setError('Starting price must be a positive number.')
      return
    }
    if (startMode === 'scheduled' && !scheduledAt) {
      setError('Please pick a scheduled start date and time.')
      return
    }
    if (imageUploading) {
      setError('Please wait for the image to finish uploading.')
      return
    }

    setSubmitting(true)
    try {
      const payload = {
        title:         title.trim(),
        description:   description.trim() || undefined,
        starting_price: price,
        image_url:     imageUrl ?? undefined,
        scheduled_start_at:
          startMode === 'scheduled' && scheduledAt
            ? new Date(scheduledAt).toISOString()
            : undefined,
      }

      const res  = await fetch('/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json()

      if (!res.ok) {
        const msg = json?.error?.details?.[0]?.message
          ?? json?.error?.message
          ?? 'Failed to create auction'
        setError(msg)
        return
      }

      router.push(`/auctions/${json.data.id}`)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Derived values ────────────────────────────────────────────────────────

  // Min datetime for the scheduler input: now + 2 minutes, formatted for datetime-local
  // in Montreal local time (America/Toronto = same zone).
  // datetime-local inputs always display and accept values in the browser's local
  // timezone — so the `min` must also be expressed in local time, not UTC.
  // We use Intl.DateTimeFormat to extract the Montreal wall-clock components so
  // the constraint is correct regardless of the server timezone (which runs UTC).
  function toMontrealLocalInputValue(date) {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Toronto',
      year:     'numeric',
      month:    '2-digit',
      day:      '2-digit',
      hour:     '2-digit',
      minute:   '2-digit',
      hour12:   false,
    })
    const parts = Object.fromEntries(fmt.formatToParts(date).map(({ type, value }) => [type, value]))
    // Returns "YYYY-MM-DDTHH:MM" which is what datetime-local expects
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
  }

  const minScheduled = toMontrealLocalInputValue(new Date(Date.now() + 2 * 60_000))

  return (
    <main className="max-w-xl mx-auto px-4 py-10">
      {/* Back link */}
      <Link
        href="/auctions"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--muted-foreground)] hover:text-foreground transition mb-8"
      >
        <svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M9.707 4.293a1 1 0 010 1.414L6.414 9H15a1 1 0 110 2H6.414l3.293 3.293a1 1 0 11-1.414 1.414l-5-5a1 1 0 010-1.414l5-5a1 1 0 011.414 0z" clipRule="evenodd" />
        </svg>
        All auctions
      </Link>

      <h1 className="text-2xl font-bold text-foreground mb-1">List a new item</h1>
      <p className="text-sm text-[var(--muted-foreground)] mb-8">
        Fill in the details below. Your item will go live immediately unless you schedule a future start time.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">

        {/* ── Item image ──────────────────────────────────────────────── */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-widest text-[var(--muted-foreground)] mb-2">
            Item image <span className="normal-case font-normal tracking-normal">(optional)</span>
          </label>

          {imagePreview ? (
            <div className="relative w-full rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--accent)]" style={{ aspectRatio: '16/9' }}>
              <img
                src={imagePreview}
                alt="Item preview"
                className="w-full h-full object-cover"
              />
              {/* Upload indicator overlay */}
              {imageUploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <div className="flex items-center gap-2 text-white text-sm font-medium">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                    </svg>
                    Uploading...
                  </div>
                </div>
              )}
              {/* Remove button */}
              {!imageUploading && (
                <button
                  type="button"
                  onClick={removeImage}
                  className="absolute top-2 right-2 h-7 w-7 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center transition"
                  aria-label="Remove image"
                >
                  <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" className="text-white" aria-hidden="true">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd"/>
                  </svg>
                </button>
              )}
              {/* Uploaded checkmark */}
              {imageUrl && !imageUploading && (
                <div className="absolute bottom-2 right-2 h-6 px-2 rounded-full bg-emerald-500/80 flex items-center gap-1 text-white text-[10px] font-semibold">
                  <svg width="10" height="10" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd"/>
                  </svg>
                  Uploaded
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-xl border-2 border-dashed border-[var(--border)] hover:border-[var(--brand)] bg-[var(--accent)] hover:bg-[var(--brand-glow)] transition flex flex-col items-center justify-center gap-2 py-10 text-[var(--muted-foreground)] hover:text-[var(--brand)]"
              style={{ aspectRatio: '16/9' }}
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"/>
              </svg>
              <span className="text-sm font-medium">Click to upload an image</span>
              <span className="text-xs">JPEG, PNG, WebP, GIF — max 5 MB</span>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={handleImageChange}
            aria-label="Upload item image"
          />

          {imageError && (
            <p className="mt-2 text-sm text-red-400">{imageError}</p>
          )}
        </div>

        {/* ── Title ───────────────────────────────────────────────────── */}
        <div>
          <label htmlFor="title" className="block text-xs font-semibold uppercase tracking-widest text-[var(--muted-foreground)] mb-2">
            Title
          </label>
          <input
            id="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Vintage Gibson Les Paul 1959"
            maxLength={255}
            required
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--accent)] text-foreground px-4 py-3 text-sm placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 transition"
          />
        </div>

        {/* ── Description ─────────────────────────────────────────────── */}
        <div>
          <label htmlFor="description" className="block text-xs font-semibold uppercase tracking-widest text-[var(--muted-foreground)] mb-2">
            Description <span className="normal-case font-normal tracking-normal">(optional)</span>
          </label>
          <textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the item — condition, provenance, dimensions..."
            rows={4}
            maxLength={2000}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--accent)] text-foreground px-4 py-3 text-sm placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 transition resize-y"
          />
          <p className="text-[11px] text-[var(--muted-foreground)] text-right mt-1">{description.length}/2000</p>
        </div>

        {/* ── Starting price ──────────────────────────────────────────── */}
        <div>
          <label htmlFor="price" className="block text-xs font-semibold uppercase tracking-widest text-[var(--muted-foreground)] mb-2">
            Starting price
          </label>
          <div className="flex items-center gap-0">
            <span className="flex items-center justify-center h-11 px-3 rounded-l-lg border border-r-0 border-[var(--border)] bg-[var(--surface)] text-[var(--muted-foreground)] text-sm font-mono select-none">
              $
            </span>
            <input
              id="price"
              type="number"
              min="0.01"
              step="0.01"
              value={startingPrice}
              onChange={(e) => setStartingPrice(e.target.value)}
              placeholder="0.00"
              required
              className="flex-1 h-11 rounded-r-lg border border-[var(--border)] bg-[var(--accent)] text-foreground px-3 text-sm font-mono placeholder:text-[var(--muted-foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 transition"
            />
          </div>
        </div>

        {/* ── Start time ──────────────────────────────────────────────── */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-widest text-[var(--muted-foreground)] mb-3">
            When to start
          </label>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setStartMode('now')}
              className={`flex-1 rounded-lg border px-4 py-3 text-sm font-medium transition text-left ${
                startMode === 'now'
                  ? 'border-[var(--brand)] bg-[var(--brand-glow)] text-[var(--brand)]'
                  : 'border-[var(--border)] bg-[var(--accent)] text-[var(--muted-foreground)] hover:border-[var(--brand)]/50'
              }`}
            >
              <span className="block font-semibold mb-0.5">Start now</span>
              <span className="text-xs opacity-70">Goes live immediately</span>
            </button>
            <button
              type="button"
              onClick={() => setStartMode('scheduled')}
              className={`flex-1 rounded-lg border px-4 py-3 text-sm font-medium transition text-left ${
                startMode === 'scheduled'
                  ? 'border-[var(--brand)] bg-[var(--brand-glow)] text-[var(--brand)]'
                  : 'border-[var(--border)] bg-[var(--accent)] text-[var(--muted-foreground)] hover:border-[var(--brand)]/50'
              }`}
            >
              <span className="block font-semibold mb-0.5">Schedule</span>
              <span className="text-xs opacity-70">Pick a future date &amp; time</span>
            </button>
          </div>

          {startMode === 'scheduled' && (
            <div className="mt-3">
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                min={minScheduled}
                required
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--accent)] text-foreground px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/40 transition"
                aria-label="Scheduled start time"
              />
              <p className="text-xs text-[var(--muted-foreground)] mt-1.5">
                Times are in Montreal time (ET). The auction activates automatically and runs for 5 minutes.
              </p>
            </div>
          )}
        </div>

        {/* ── Error ───────────────────────────────────────────────────── */}
        {error && (
          <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        {/* ── Submit ──────────────────────────────────────────────────── */}
        <button
          type="submit"
          disabled={submitting || imageUploading}
          className="w-full rounded-lg bg-[var(--brand)] hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-black font-bold py-3.5 text-sm transition flex items-center justify-center gap-2"
        >
          {submitting && (
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
          )}
          {submitting
            ? 'Creating auction...'
            : startMode === 'scheduled'
            ? 'Schedule auction'
            : 'List item now'}
        </button>
      </form>
    </main>
  )
}
