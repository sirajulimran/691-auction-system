'use client'

import { useEffect, useState } from 'react'

/**
 * DocToc — Right-rail Table of Contents for a documentation page.
 *
 * Reads the list of headings passed via `items` and tracks which
 * section is currently in the viewport using an IntersectionObserver.
 * Clicking an item scrolls smoothly to the corresponding heading anchor.
 *
 * @param {Object}   props
 * @param {Array<{id: string, label: string}>} props.items - TOC entries.
 */
export default function DocToc({ items }) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? '')

  useEffect(() => {
    if (!items.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id)
          }
        })
      },
      {
        // Trigger when element is near the top of the viewport
        rootMargin: '-10% 0% -80% 0%',
        threshold: 0,
      }
    )

    items.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })

    return () => observer.disconnect()
  }, [items])

  return (
    <aside
      className="hidden xl:block w-52 shrink-0"
      aria-label="On this page"
    >
      <div className="sticky top-20">
        <p className="text-[10px] font-mono text-[var(--muted-foreground)] uppercase tracking-widest mb-3">
          On this page
        </p>
        <ul className="space-y-1">
          {items.map(({ id, label }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault()
                  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
                  setActiveId(id)
                }}
                className={[
                  'block text-xs py-1 border-l-2 pl-3 transition-all duration-100',
                  activeId === id
                    ? 'border-[var(--brand)] text-[var(--brand)] font-medium'
                    : 'border-[var(--border)] text-[var(--muted-foreground)] hover:text-foreground hover:border-[var(--accent)]',
                ].join(' ')}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
