import { useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, SectionTitle, inputClass } from './ui'
import { formatDate, formatIDR } from '../lib/format'
import { CATEGORIES, INCOME_CATEGORIES } from '../lib/presets'

const catName = (id) =>
  CATEGORIES.find((c) => c.id === id)?.name ||
  INCOME_CATEGORIES.find((c) => c.id === id)?.name ||
  id

const catIcon = (id) => CATEGORIES.find((c) => c.id === id)?.icon || '\u{1F4E6}'

export function TransactionList({ transactions, onEdit, onDelete, onAdd }) {
  const [filterType, setFilterType] = useState('all')
  const [filterCat, setFilterCat] = useState('all')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return transactions
      .filter((t) => (filterType === 'all' ? true : t.type === filterType))
      .filter((t) => (filterCat === 'all' ? true : t.categoryId === filterCat))
      .filter((t) =>
        q ? (t.note || '').toLowerCase().includes(q) || catName(t.categoryId).toLowerCase().includes(q) : true,
      )
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  }, [transactions, filterType, filterCat, query])

  const grouped = useMemo(() => {
    const map = new Map()
    for (const t of filtered) {
      if (!map.has(t.date)) map.set(t.date, [])
      map.get(t.date).push(t)
    }
    return [...map.entries()]
  }, [filtered])

  return (
    <Card className="p-4 sm:p-5">
      <SectionTitle
        icon={'\u{1F4B3}'}
        title="Riwayat Transaksi"
        subtitle={`${filtered.length} transaksi ditampilkan`}
        action={
          <Button size="sm" onClick={onAdd}>
            + Tambah
          </Button>
        }
      />

      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <input
          className={inputClass}
          placeholder="Cari catatan atau kategori..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className={inputClass}
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="all">Semua tipe</option>
          <option value="income">Pemasukan</option>
          <option value="expense">Pengeluaran</option>
        </select>
        <select
          className={inputClass}
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
        >
          <option value="all">Semua kategori</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          {INCOME_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {grouped.length === 0 ? (
        <EmptyState
          icon={'\u{1F4D3}'}
          title="Belum ada transaksi"
          desc="Belum ada transaksi yang cocok dengan filter. Coba ubah filter atau tambah transaksi baru."
          action={
            <Button onClick={onAdd}>+ Tambah Transaksi</Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(([date, items]) => {
            const dayTotal = items.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0)
            return (
              <div key={date}>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {formatDate(date)}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      dayTotal >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {dayTotal >= 0 ? '+' : '-'}
                    {formatIDR(Math.abs(dayTotal))}
                  </span>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-700/70">
                  {items.map((t) => (
                    <li
                      key={t.id}
                      className="group flex items-center gap-3 rounded-xl px-1 py-2.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-base dark:bg-slate-700">
                        {catIcon(t.categoryId)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                          {t.note || catName(t.categoryId)}
                        </p>
                        <p className="truncate text-xs text-slate-400 dark:text-slate-500">
                          {catName(t.categoryId)}
                        </p>
                      </div>
                      <Badge tone={t.type === 'income' ? 'green' : 'slate'} className="hidden sm:inline-flex">
                        {t.type === 'income' ? 'Masuk' : 'Keluar'}
                      </Badge>
                      <span
                        className={`w-28 shrink-0 text-right text-sm font-semibold tabular-nums ${
                          t.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {t.type === 'income' ? '+' : '-'}
                        {formatIDR(t.amount)}
                      </span>
                      <div className="flex shrink-0 gap-1 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          onClick={() => onEdit(t)}
                          aria-label="Edit transaksi"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => onDelete(t.id)}
                          aria-label="Hapus transaksi"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M3 6h18M8 6V4h8v2m-9 0v14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V6" />
                          </svg>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
