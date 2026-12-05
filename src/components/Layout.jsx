import { Button } from './ui'

/* ------------------------------- Ikon SVG ------------------------------- */

const ICON = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  transaksi: (
    <>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H19a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5Z" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
    </>
  ),
  preset: (
    <>
      <path d="M4 6h10" />
      <path d="M18 6h2" />
      <circle cx="16" cy="6" r="2" />
      <path d="M4 12h4" />
      <path d="M12 12h8" />
      <circle cx="10" cy="12" r="2" />
      <path d="M4 18h12" />
      <circle cx="18" cy="18" r="2" />
    </>
  ),
  budget: (
    <>
      <path d="M3 9a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" />
      <path d="M3 10h18" />
      <path d="M15 5v4" />
    </>
  ),
  laporan: (
    <>
      <path d="M4 20V10" />
      <path d="M10 20V4" />
      <path d="M16 20v-7" />
      <path d="M22 20H2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  sinkron: (
    <>
      <path d="M21 12a9 9 0 0 1-9 9 9 9 0 0 1-8.5-6" />
      <path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 8.5 6" />
      <path d="M20 3v5h-5" />
      <path d="M4 21v-5h5" />
    </>
  ),
  wallet: (
    <>
      <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6H18a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z" />
      <path d="M3 9h15" />
      <path d="M17 13.5h.01" />
    </>
  ),
}

function NavIcon({ name, className = '' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {ICON[name]}
    </svg>
  )
}

/* --------------------------- Struktur navigasi -------------------------- */

const NAV_GROUPS = [
  {
    label: 'Utama',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
      { id: 'transaksi', label: 'Transaksi', icon: 'transaksi' },
    ],
  },
  {
    label: 'Perencanaan',
    items: [
      { id: 'preset', label: 'Preset Budget', icon: 'preset' },
      { id: 'budget', label: 'Budget Kategori', icon: 'budget' },
      { id: 'target', label: 'Target Tabungan', icon: 'target' },
    ],
  },
  {
    label: 'Analitik',
    items: [{ id: 'laporan', label: 'Laporan', icon: 'laporan' }],
  },
]

const NAV_FLAT = NAV_GROUPS.flatMap((g) => g.items)

export function Sidebar({ active, onChange, activePreset, onOpenSync }) {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white/70 p-4 backdrop-blur-sm dark:border-slate-700/70 dark:bg-slate-900/40 lg:flex">
      {/* Brand */}
      <div className="mb-7 flex items-center gap-3 px-1">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_6px_16px_-8px_rgba(44,71,136,0.9)]">
          <NavIcon name="wallet" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[15px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
            FinTrack
          </p>
          <p className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
            Pengelola Uang Cerdas
          </p>
        </div>
      </div>

      {/* Menu */}
      <nav className="flex flex-col gap-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
              {group.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const isActive = active === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => onChange(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13.5px] font-medium transition ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
                        : 'text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    {isActive ? (
                      <span
                        className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-600 dark:bg-brand-400"
                        aria-hidden="true"
                      />
                    ) : null}
                    <NavIcon
                      name={item.icon}
                      className={`h-[18px] w-[18px] shrink-0 transition ${
                        isActive
                          ? 'text-brand-600 dark:text-brand-300'
                          : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                      }`}
                    />
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Preset aktif + sinkronisasi */}
      <div className="mt-auto space-y-3">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-4 text-white shadow-[0_10px_30px_-18px_rgba(44,71,136,0.95)]">
          <div
            className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/10"
            aria-hidden="true"
          />
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/70">
            Preset Aktif
          </p>
          <p className="mt-1.5 text-sm font-bold leading-tight">{activePreset?.name}</p>
          <p className="mt-1 text-[11px] leading-snug text-white/75">{activePreset?.tagline}</p>
        </div>
        <button
          onClick={onOpenSync}
          className="flex w-full items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-left text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <NavIcon name="sinkron" className="h-4 w-4 text-slate-400" />
          Sinkronisasi
        </button>
      </div>
    </aside>
  )
}

export function MobileNav({ active, onChange }) {
  return (
    <nav className="sticky bottom-0 z-30 flex border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden dark:border-slate-700 dark:bg-slate-900/95">
      {NAV_FLAT.slice(0, 5).map((item) => {
        const isActive = active === item.id
        return (
          <button
            key={item.id}
            onClick={() => onChange(item.id)}
            className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition ${
              isActive ? 'text-brand-600 dark:text-brand-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <NavIcon name={item.icon} className="h-[18px] w-[18px]" />
            {item.label.split(' ')[0]}
          </button>
        )
      })}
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
