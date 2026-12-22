type ShellView = 'catalog' | 'listing' | 'administrator' | 'unit' | 'missing'

function viewForPath(path: string): ShellView {
  if (path === '/') return 'catalog'
  if (/^\/l\/[^/]+\/?$/.test(path)) return 'listing'
  if (path === '/admin' || path === '/admin/') return 'administrator'
  if (path === '/unit' || path === '/unit/') return 'unit'
  return 'missing'
}

const titles: Record<ShellView, string> = {
  catalog: 'Public catalog',
  listing: 'Public listing',
  administrator: 'Administrator area',
  unit: 'Unit area',
  missing: 'Page not found',
}

// The shell contains no private data. Each private view will mount its
// authenticated application only after the server confirms the session.
export function AppShell({ path }: { path: string }) {
  const view = viewForPath(path)
  return (
    <div className="min-h-screen bg-white font-access text-access-ink">
      <header className="border-b border-access-border px-5 py-4">
        <a href="/" className="font-semibold text-access-primary focus-visible:outline-2 focus-visible:outline-access-focus">
          BH-Lisenhold
        </a>
      </header>
      <main className="mx-auto max-w-4xl px-5 py-8">
        <h1 className="text-2xl font-semibold">{titles[view]}</h1>
        {view === 'catalog' && (
          <nav aria-label="Account areas" className="mt-6 flex flex-wrap gap-4">
            <a className="text-access-primary underline" href="/admin">Administrator</a>
            <a className="text-access-primary underline" href="/unit">Unit account</a>
          </nav>
        )}
        {view === 'missing' && <p className="mt-3"><a className="underline" href="/">Return to catalog</a></p>}
      </main>
    </div>
  )
}
