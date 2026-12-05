import { useMemo, useState } from 'react'
import { Badge, Button, Card, ProgressBar, SectionTitle, inputClass } from './ui'
import { CATEGORIES, GROUPS, GROUP_ORDER } from '../lib/presets'
import { formatIDR, parseAmount, pct } from '../lib/format'

export function BudgetPanel({ allocation, budgets, onSetBudget, onSuggest, activePreset, monthIncome }) {
  const [drafts, setDrafts] = useState({})

  function commit(categoryId) {
    const raw = drafts[categoryId]
    if (raw === undefined) return
    onSetBudget(categoryId, parseAmount(raw))
    setDrafts((d) => {
      const next = { ...d }
      delete next[categoryId]
      return next
    })
  }

  const grouped = useMemo(
    () =>
      GROUP_ORDER.map((gk) => ({
        group: GROUPS[gk],
        items: CATEGORIES.filter((c) => c.group === gk),
      })),
    [],
  )

  const unallocated = allocation.leftover

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={'\u{1F4B8}'}
          title="Budget per Kategori"
          subtitle="Atur limit tiap kategori (amplop). Nilai kosong = memakai alokasi preset."
          action={
            <Button size="sm" variant="soft" onClick={onSuggest}>
              Isi Otomatis dari Preset
            </Button>
          }
        />

        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Total budget
            </p>
            <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
              {formatIDR(allocation.totalBudget)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Terpakai
            </p>
            <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
              {formatIDR(allocation.totalExpense)}
            </p>
          </div>
          <div
            className={`rounded-xl p-3 ${
              unallocated < 0
                ? 'bg-rose-50 dark:bg-rose-500/10'
                : 'bg-emerald-50 dark:bg-emerald-500/10'
            }`}
          >
            <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {activePreset.type === 'zero' ? 'Sisa (harus nol)' : 'Belum dialokasikan'}
            </p>
            <p
              className={`mt-1 text-sm font-bold ${
                unallocated < 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {formatIDR(unallocated)}
            </p>
          </div>
        </div>

        {activePreset.type === 'zero' && unallocated !== 0 ? (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            {unallocated > 0
              ? `Masih ada ${formatIDR(unallocated)} yang belum dialokasikan. Tambahkan limit kategori sampai sisanya nol (Zero-Based).`
              : `Total budget melebihi pemasukan sebesar ${formatIDR(Math.abs(unallocated))}. Kurangi salah satu limit.`}
          </p>
        ) : null}

        <div className="space-y-6">
          {grouped.map(({ group, items }) => (
            <div key={group.key}>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: group.color }} />
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">{group.label}</h4>
                <Badge tone="slate">{items.length} kategori</Badge>
              </div>

              <div className="space-y-2.5">
                {items.map((c) => {
                  const row = allocation.categories.find((x) => x.id === c.id)
                  const manual = budgets[c.id]
                  const draft = drafts[c.id]
                  const shown = draft !== undefined ? draft : manual ?? ''
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center dark:border-slate-700"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="text-lg">{c.icon}</span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                            {c.name}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500">
                            Terpakai {formatIDR(row?.spent || 0)}
                            {row?.budget ? ` · batas ${formatIDR(row.budget)}` : ' · ikut preset'}
                          </p>
                        </div>
                      </div>

                      <div className="w-full sm:w-40">
                        <div className="relative">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                            Rp
                          </span>
                          <input
                            inputMode="numeric"
                            className={`${inputClass} pl-9 text-right tabular-nums`}
                            value={shown}
                            placeholder="0"
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [c.id]: e.target.value }))
                            }
                            onBlur={() => commit(c.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex w-full items-center gap-2 sm:w-36">
                        <ProgressBar percent={row?.percent || 0} height="h-1.5" />
                        <span className="w-9 shrink-0 text-right text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                          {row?.percent || 0}%
                        </span>
                      </div>

                      {manual ? (
                        <button
                          onClick={() => onSetBudget(c.id, 0)}
                          aria-label={`Hapus limit ${c.name}`}
                          className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
                          </svg>
                        </button>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={'\u{1F4A1}'}
          title="Rekomendasi Alokasi"
          subtitle={`Dihitung dari pemasukan ${formatIDR(monthIncome)} memakai preset ${activePreset.name}`}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {GROUP_ORDER.map((gk) => {
            const g = allocation.groups.find((x) => x.key === gk)
            return (
              <div key={gk} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: GROUPS[gk].color }} />
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {GROUPS[gk].label}
                  </p>
                </div>
                <p className="mt-1.5 text-lg font-bold text-slate-800 dark:text-slate-100">
                  {formatIDR(g?.budget || 0)}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {allocation.ratios?.[gk] ?? 0}% dari pemasukan
                </p>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
          Tingkat pemakaian budget saat ini: {pct(allocation.totalExpense, allocation.totalBudget)}% dari
          total alokasi.
        </p>
      </Card>
    </div>
  )
}
