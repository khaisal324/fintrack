export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_28px_-20px_rgba(15,23,42,0.25)] dark:border-slate-700/70 dark:bg-slate-800/60 dark:shadow-none ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export function SectionTitle({ icon, title, subtitle, action }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {icon ? (
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-lg dark:bg-brand-500/15">
            {icon}
          </span>
        ) : null}
        <div>
          <h3 className="text-[15px] font-semibold tracking-tight text-slate-800 dark:text-slate-100">
            {title}
          </h3>
          {subtitle ? (
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {action}
    </div>
  )
}

const BTN_VARIANTS = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 focus-visible:outline-brand-600 disabled:bg-brand-600/50',
  soft: 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600',
  outline:
    'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/60',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  ghost:
    'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700/60',
  /*
   * Untuk dipakai di atas latar gradien brand.
   * PENTING: jangan menulis `bg-white text-brand-700` lewat className —
   * utility `text-white` pada variant primary berada SESUDAH `text-brand-700`
   * di stylesheet Tailwind, sehingga teksnya jadi putih di atas putih.
   * Karena itu warna teks & latar dikunci dalam satu variant.
   */
  inverse: 'bg-white text-brand-700 shadow-sm hover:bg-white/90',
  ghostLight: 'border border-white/30 bg-white/10 text-white hover:bg-white/20',
  /* Tombol gambar-gambar "berbahaya" yang tetap ringan (tanpa latar merahsolid). */
  dangerGhost:
    'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  type = 'button',
  ...props
}) {
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-sm',
  }
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${sizes[size]} ${BTN_VARIANTS[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

/**
 * Kartu statistik.
 *
 * Setiap nada punya warna nilai + warna lencana ikon supaya Dashboard
 * cepat dibaca: saldo (brand), pemasukan (hijau), pengeluaran (merah).
 */
export function StatCard({ label, value, sub, tone = 'default', icon }) {
  const tones = {
    default: {
      value: 'text-slate-800 dark:text-slate-100',
      chip: 'bg-slate-100 text-slate-500 dark:bg-slate-700/60 dark:text-slate-300',
      accent: 'bg-slate-300 dark:bg-slate-600',
    },
    income: {
      value: 'text-emerald-600 dark:text-emerald-400',
      chip: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
      accent: 'bg-emerald-500',
    },
    expense: {
      value: 'text-rose-600 dark:text-rose-400',
      chip: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
      accent: 'bg-rose-500',
    },
    brand: {
      value: 'text-brand-700 dark:text-brand-300',
      chip: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300',
      accent: 'bg-brand-600',
    },
    amber: {
      value: 'text-amber-600 dark:text-amber-400',
      chip: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
      accent: 'bg-amber-500',
    },
  }
  const t = tones[tone] ?? tones.default

  return (
    <Card className="relative overflow-hidden p-4 sm:p-5">
      {/* garis aksen tipis di sisi atas kartu */}
      <span className={`absolute inset-x-0 top-0 h-0.5 ${t.accent} opacity-70`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </p>
        {icon ? (
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm ${t.chip}`}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className={`mt-2.5 text-2xl font-bold tracking-tight tabular-nums ${t.value}`}>{value}</p>
      {sub ? (
        <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{sub}</p>
      ) : null}
    </Card>
  )
}

export function ProgressBar({ percent, tone = 'auto', className = '', height = 'h-2' }) {
  const safe = Math.max(0, Math.min(100, percent || 0))
  let color = 'bg-emerald-500'
  if (tone === 'auto') {
    if (percent > 100) color = 'bg-rose-500'
    else if (percent >= 85) color = 'bg-amber-500'
    else color = 'bg-emerald-500'
  } else if (tone === 'brand') color = 'bg-brand-500'
  else if (tone === 'danger') color = 'bg-rose-500'
  else if (tone === 'warn') color = 'bg-amber-500'
  return (
    <div className={`w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700 ${height} ${className}`}>
      <div
        className={`${height} rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${safe}%` }}
      />
    </div>
  )
}

export function Badge({ children, tone = 'slate', className = '' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
    red: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    blue: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    brand: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export function EmptyState({ icon = '\u{1F4C8}', title, desc, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-600">
      <div className="mb-3 text-4xl">{icon}</div>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {desc ? (
        <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">{desc}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  if (!open) return null
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-3xl', xl: 'max-w-5xl' }
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${widths[size]} max-h-[92vh] animate-scale-in overflow-y-auto rounded-t-2xl bg-white shadow-xl dark:bg-slate-900 sm:rounded-2xl`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
            {subtitle ? (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            ) : null}
          </div>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer ? (
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-700 dark:bg-slate-900/80">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function Field({ label, hint, children, required }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
        {required ? <span className="ml-0.5 text-rose-500">*</span> : null}
      </span>
      {children}
      {hint ? (
        <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">{hint}</span>
      ) : null}
    </label>
  )
}

export const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500'
