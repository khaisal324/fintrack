import { useMemo } from 'react'
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts'
import { Button, Card, EmptyState, SectionTitle, StatCard } from './ui'
import { CATEGORIES, GROUPS } from '../lib/presets'
import { formatCompact, formatIDR, lastMonths, monthKey, monthLabel, shortMonthLabel } from '../lib/format'

const AXIS = { stroke: '#94a3b8', fontSize: 11 }
const GRID = { stroke: '#e2e8f0', strokeDasharray: '3 3', vertical: false }

function TooltipBox({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-800">
      {label ? <p className="mb-1 font-semibold text-slate-700 dark:text-slate-200">{label}</p> : null}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />
          {p.name}: {formatIDR(p.value)}
        </p>
      ))}
    </div>
  )
}

export function Reports({ transactions, month, onExportCSV, onExportJSON, onImportJSON }) {
  const months = useMemo(() => lastMonths(month, 6), [month])

  const trend = useMemo(() => {
    return months.map((mk) => {
      const rows = transactions.filter((t) => monthKey(t.date) === mk)
      const income = rows
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + Number(t.amount || 0), 0)
      const expense = rows
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + Number(t.amount || 0), 0)
      return {
        month: shortMonthLabel(mk),
        fullMonth: monthLabel(mk),
        key: mk,
        income,
        expense,
        net: income - expense,
      }
    })
  }, [transactions, months])

  const byCategory = useMemo(() => {
    const rows = transactions.filter((t) => t.type === 'expense' && monthKey(t.date) === month)
    const map = new Map()
    for (const t of rows) {
      map.set(t.categoryId, (map.get(t.categoryId) || 0) + Number(t.amount || 0))
    }
    return [...map.entries()]
      .map(([id, value]) => {
        const c = CATEGORIES.find((x) => x.id === id)
        return {
          id,
          name: c?.name || id,
          icon: c?.icon || '\u{1F4E6}',
          color: c?.color || '#94a3b8',
          group: c?.group || 'wants',
          value,
        }
      })
      .sort((a, b) => b.value - a.value)
  }, [transactions, month])

  const byGroup = useMemo(() => {
    const map = { needs: 0, wants: 0, savings: 0 }
    for (const c of byCategory) {
      if (map[c.group] !== undefined) map[c.group] += c.value
    }
    return Object.entries(map).map(([key, value]) => ({
      key,
      name: GROUPS[key].label,
      value,
      color: GROUPS[key].color,
    }))
  }, [byCategory])

  const totalExpense = byCategory.reduce((s, c) => s + c.value, 0)
  const totalIncome = trend.find((t) => t.key === month)?.income ?? 0

  const donutData = byCategory.length
    ? byCategory
    : [{ id: 'empty', name: 'Belum ada data', value: 1, color: '#cbd5e1', icon: '' }]

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pengeluaran 6 Bulan" value={formatCompact(trend.reduce((s, t) => s + t.expense, 0))} tone="expense" icon={'\u{1F4B3}'} />
        <StatCard label="Pemasukan 6 Bulan" value={formatCompact(trend.reduce((s, t) => s + t.income, 0))} tone="income" icon={'\u{1F4B8}'} />
        <StatCard
          label="Rata-rata Bulanan"
          value={formatCompact(trend.reduce((s, t) => s + t.expense, 0) / (months.length || 1))}
          sub="Pengeluaran per bulan"
          tone="amber"
          icon={'\u{1F4C9}'}
        />
        <StatCard
          label="Tingkat Hemat"
          value={`${totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : 0}%`}
          sub="Dari pemasukan bulan ini"
          tone="brand"
          icon={'\u{1F4BC}'}
        />
      </div>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={'\u{1F4C8}'}
          title="Tren Arus Kas 6 Bulan"
          subtitle="Perbandingan pemasukan dan pengeluaran tiap bulan"
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="soft" onClick={onExportCSV}>
                Export CSV
              </Button>
              <Button size="sm" variant="soft" onClick={onExportJSON}>
                Export JSON
              </Button>
              <Button size="sm" variant="soft" onClick={onImportJSON}>
                Import
              </Button>
            </div>
          }
        />
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" tick={AXIS} axisLine={false} tickLine={false} />
              <YAxis
                tick={AXIS}
                axisLine={false}
                tickLine={false}
                width={62}
                tickFormatter={(v) => formatCompact(v)}
              />
              <Tooltip content={<TooltipBox />} cursor={{ fill: 'rgba(148,163,184,.12)' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="income" name="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expense" name="Pengeluaran" fill="#f43f5e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionTitle icon={'\u{1F369}'} title="Komposisi Pengeluaran" subtitle={`Per kategori bulan ${monthLabel(month)}`} />
          {byCategory.length === 0 ? (
            <EmptyState icon={'\u{1F4D3}'} title="Belum ada data pengeluaran" desc="Catat pengeluaran di bulan ini untuk melihat komposisinya." />
          ) : (
            <>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<TooltipBox />} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1.5">
                {byCategory.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                      <span className="truncate">
                        {c.icon} {c.name}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">
                      {formatIDR(c.value)} · {totalExpense ? Math.round((c.value / totalExpense) * 100) : 0}%
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionTitle icon={'\u{1F4CA}'} title="Pos Budget" subtitle="Rincian pengeluaran per posisi dalam preset aktif" />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byGroup}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={3}
                  stroke="none"
                >
                  {byGroup.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<TooltipBox />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="month" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} width={62} tickFormatter={(v) => formatCompact(v)} />
                <Tooltip content={<TooltipBox />} />
                <Line type="monotone" dataKey="net" name="Saldo bersih" stroke="#0ea5e9" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  )
}
