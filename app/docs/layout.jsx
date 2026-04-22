import DocsSidebar from '@/components/docs/DocsSidebar'
import DocsHeader from '@/components/docs/DocsHeader'

/**
 * DocsLayout — Root layout for the /docs section.
 *
 * Wraps all documentation pages with a persistent sidebar for navigation
 * and a top header bar showing the current section.
 *
 * @param {Object}      props
 * @param {React.ReactNode} props.children — The active doc page content.
 */
export default function DocsLayout({ children }) {
  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* ── Left sidebar ── */}
      <DocsSidebar />

      {/* ── Main content area ── */}
      <div className="flex flex-col flex-1 min-w-0">
        <DocsHeader />
        <main className="flex-1 px-6 py-10 max-w-4xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
