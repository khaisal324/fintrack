import { Button } from './ui'

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '\u{1F4CA}' },
  { id: 'transaksi', label: 'Transaksi', icon: '\u{1F4B3}' },
  { id: 'preset', label: 'Preset Budget', icon: '\u{1F3AF}' },
  { id: 'budget', label: 'Budget Kategori', icon: '\u{1F4B8}' },
  { id: 'laporan', label: 'Laporan', icon: '\u{1F4C8}' },
  { id: 'target', label: 'Target Tabungan', icon: '\u{1F3AF}' },
]

export function Sidebar({ active, onChange, activePreset, onOpenSync }) {
  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white/80 p-4 dark:border-slate-700/70 dark:bg-slate-900/50 lg:flex">
      <div className="mb-6 flex items-center gap-2.5 px-1">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-lg text-white">
          {'\u{1F4B0}'}
        </span>
        <div>
          <p className="text-sm font-bold leading-tight text-slate-800 dark:text-white">FinTrack</p>
          <p className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
            Pengelola Uang Cerdas
          </p>
        </div>
      </div>

      <nav className="flex flex-col gap-1">
        {NAV.map((item) => (
          <button
            key={item.id}
            onClick={() => onChange(item.id)}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${
              active === item.id
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <span className="text-base">{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="mt-auto space-y-3">
        <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-700 p-4 text-white">
          <p className="text-[11px] font-medium uppercase tracking-wide text-white/70">
            Preset Aktif
          </p>
          <p className="mt-1 text-sm font-bold leading-tight">{activePreset?.name}</p>
          <p className="mt-1 text-[11px] leading-snug text-white/80">{activePreset?.tagline}</p>
        </div>
        <button
          onClick={onOpenSync}
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-left text-xs font-medium text-slate-600 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <span className="text-base">{'\u{1F504}'}</span> Sinkronisasi
        </button>
      </div>
    </aside>
  )
}

export function MobileNav({ active, onChange }) {
  return (
    <nav className="sticky bottom-0 z-30 flex border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden dark:border-slate-700 dark:bg-slate-900/95">
      {NAV.slice(0, 5).map((item) => (
        <button
          key={item.id}
          onClick={() => onChange(item.id)}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition ${
            active === item.id
              ? 'text-brand-600 dark:text-brand-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <span className="text-lg leading-none">{item.icon}</span>
          {item.label.split(' ')[0]}
        </button>
      ))}
    </nav>
  )
}

export function Header({
  month,
  onMonthChange,
  theme,
  onToggleTheme,
  onAdd,
  title,
  subtitle,
  syncBadge,
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-700/70 dark:bg-slate-900/85">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-base font-bold text-slate-800 dark:text-white sm:text-lg">
            {title}
          </h1>
          {subtitle ? (
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {syncBadge}
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 dark:border-slate-600">
            <button
              onClick={() => onMonthChange(month, -1)}
              aria-label="Bulan sebelumnya"
              className="px-2.5 py-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span className="min-w-[104px] border-x border-slate-200 px-2 py-2 text-center text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">
              {month}
            </span>
            <button
              onClick={() => onMonthChange(month, 1)}
              aria-label="Bulan berikutnya"
              className="px-2.5 py-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <button
            onClick={onToggleTheme}
            aria-label="Ganti tema"
            className="rounded-xl border border-slate-300 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'dark' ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" strokeLinecap="round" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" strokeLinejoin="round" />
              </svg>
            )}
          </button>

          <Button onClick={onAdd} className="hidden sm:inline-flex">
            <span className="text-base leading-none">+</span> Transaksi
          </Button>
        </div>
      </div>
    </header>
  )
}
