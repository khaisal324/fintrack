import { Badge, Button, Card, ProgressBar, SectionTitle, StatCard } from './ui'
import { formatIDR, formatCompact, pct } from '../lib/format'
import { GROUPS } from '../lib/presets'

export function Dashboard({
  allocation,
  activePreset,
  monthIncome,
  monthExpense,
  balance,
  goals,
  hasAnyData,
  sampleLoaded,
  onAdd,
  onGoBudget,
  onGoPreset,
  onLoadSample,
}) {
  const groups = allocation.groups
  const overCats = allocation.categories.filter((c) => c.over)
  const nearCats = allocation.categories.filter((c) => c.warning)

  const savingsRate = monthIncome > 0 ? pct(monthExpense, monthIncome) : 0

  return (
    <div className="space-y-5">
      {hasAnyData ? null : (
        /* ---------- Kosong: akun & perangkat baru mulai bersih ---------- */
        <Card className="relative overflow-hidden border-brand-200/70 bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white shadow-[0_18px_44px_-28px_rgba(44,71,136,0.95)] sm:p-8">
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 right-24 h-40 w-40 rounded-full bg-white/[0.07]"
            aria-hidden="true"
          />
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">
            Mulai dari nol
          </p>
          <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
            Semua bersih, belum ada transaksi
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/80">
            Catat pemasukan pertama kamu, atau isi data contoh kalau mau melihat
            cara kerja aplikasi dengan data yang sudah terisi.
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Button size="sm" variant="inverse" onClick={onAdd}>
              + Catat Transaksi Pertama
            </Button>
            {onLoadSample ? (
              <Button size="sm" variant="ghostLight" onClick={onLoadSample}>
                Isi Data Contoh
              </Button>
            ) : null}
          </div>
        </Card>
      )}

      {sampleLoaded ? (
        <Card className="flex items-start gap-3 border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <span className="mt-0.5 text-base leading-none" aria-hidden="true">
            {'\u{26A0}\uFE0F'}
          </span>
          <div>
            <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              Ini masih data contoh
            </p>
            <p className="mt-0.5 text-xs text-amber-800/80 dark:text-amber-200/70">
              Hapus kapan saja lewat <b>Pengaturan &amp; Data → Hapus Semua Data</b>, lalu mulai
              mencatat transaksimu sendiri.
            </p>
          </div>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Saldo Bulan Ini"
          value={formatIDR(balance)}
          sub={balance >= 0 ? 'Surplus — bagus!' : 'Defisit — perlu ditinjau'}
          tone={balance >= 0 ? 'income' : 'expense'}
          icon={balance >= 0 ? '\u{1F4C8}' : '\u{26A0}\uFE0F'}
        />
        <StatCard label="Pemasukan" value={formatIDR(monthIncome)} sub={`${formatCompact(monthIncome)}`} tone="income" icon={'\u{1F4B8}'} />
        <StatCard label="Pengeluaran" value={formatIDR(monthExpense)} sub={`${savingsRate}% dari pemasukan`} tone="expense" icon={'\u{1F4B3}'} />
        <StatCard
          label="Sisa Budget"
          value={formatIDR(allocation.leftover)}
          sub={
            activePreset.type === 'zero'
              ? allocation.leftover === 0
                ? 'Sempurna, sisa nol ✓'
                : 'Belum dialokasikan'
              : 'Belum dialokasikan dari pemasukan'
          }
          tone={allocation.leftover < 0 ? 'expense' : 'brand'}
          icon={'\u{1F3AF}'}
        />
      </div>

      {overCats.length > 0 ? (
        <Card className="border-rose-200 bg-rose-50/60 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
          <div className="flex items-start gap-3">
            <span className="text-xl">{'\u{1F6A8}'}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-rose-800 dark:text-rose-200">
                {overCats.length} kategori melebihi batas budget
              </p>
              <p className="mt-0.5 text-xs text-rose-700/80 dark:text-rose-200/70">
                {overCats
                  .map((c) => `${c.name} (+${formatIDR(Math.abs(c.remaining))})`)
                  .join(' · ')}
              </p>
              <Button size="sm" variant="soft" className="mt-2" onClick={onGoBudget}>
                Tinjau Budget Kategori
              </Button>
            </div>
          </div>
        </Card>
      ) : nearCats.length > 0 ? (
        <Card className="border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex items-start gap-3">
            <span className="text-xl">{'\u{26A0}\uFE0F'}</span>
            <div>
              <p className="text-sm font-bold text-amber-800 dark:text-amber-200">
                {nearCats.length} kategori mendekati batas (≥85%)
              </p>
              <p className="mt-0.5 text-xs text-amber-700/80 dark:text-amber-200/70">
                {nearCats.map((c) => `${c.name} (${c.percent}%)`).join(' · ')}
              </p>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="self-start p-4 sm:p-5 lg:col-span-2">
          <SectionTitle
            icon={'\u{1F4CB}'}
            title="Alokasi Budget per Pos"
            subtitle={`Preset ${activePreset.name} · ${activePreset.tagline}`}
            action={
              <Button size="sm" variant="soft" onClick={onGoPreset}>
                Ganti Preset
              </Button>
            }
          />

          {groups.map((g) => (
            <div key={g.key} className="mb-4 last:mb-0">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
                  <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{g.label}</span>
                  <Badge tone={g.over ? 'red' : g.percent >= 85 ? 'amber' : 'green'}>
                    {g.percent}%
                  </Badge>
                </div>
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  {formatIDR(g.spent)} dari {formatIDR(g.budget)}
                  {g.remaining < 0 ? (
                    <span className="ml-1 font-semibold text-rose-600 dark:text-rose-400">
                      (lewat {formatIDR(Math.abs(g.remaining))})
                    </span>
                  ) : null}
                </span>
              </div>
              <ProgressBar percent={g.percent} />
              <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">{GROUPS[g.key].desc}</p>
            </div>
          ))}

          <div className="mt-4 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Total terpakai dari total budget
              </span>
              <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                {formatIDR(allocation.totalExpense)} / {formatIDR(allocation.totalBudget)}
              </span>
            </div>
            <ProgressBar percent={pct(allocation.totalExpense, allocation.totalBudget)} className="mt-2" />
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-4 sm:p-5">
            <SectionTitle icon={'\u{1F3AF}'} title="Peringkat Kategori" subtitle="Kategori pengeluaran teratas bulan ini" />
            <ul className="space-y-3">
              {[...allocation.categories]
                .filter((c) => c.spent > 0)
                .sort((a, b) => b.spent - a.spent)
                .slice(0, 6)
                .map((c) => (
                  <li key={c.id}>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                        <span>{c.icon}</span>
                        <span className="truncate">{c.name}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {formatIDR(c.spent)}
                      </span>
                    </div>
                    <ProgressBar percent={c.percent} height="h-1.5" />
                  </li>
                ))}
              {allocation.categories.every((c) => c.spent === 0) ? (
                <li className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                  Belum ada pengeluaran bulan ini.
                </li>
              ) : null}
            </ul>
          </Card>

          <Card className="p-4 sm:p-5">
            <SectionTitle icon={'\u{1F3C6}'} title="Target Tabungan" subtitle="Progres menuju target keuangan" />
            {goals.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                Belum ada target tabungan. Buat di tab "Target Tabungan".
              </p>
            ) : (
              <ul className="space-y-3">
                {goals.slice(0, 3).map((g) => {
                  const p = pct(g.saved, g.target)
                  return (
                    <li key={g.id}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                          {g.name}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {p}%
                        </span>
                      </div>
                      <ProgressBar percent={p} height="h-1.5" />
                      <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                        {formatIDR(g.saved)} dari {formatIDR(g.target)}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          {monthIncome === 0 && monthExpense === 0 ? (
            <Card className="bg-gradient-to-br from-brand-600 to-brand-700 p-5 text-white">
              <p className="text-sm font-bold">Belum ada transaksi bulan ini</p>
              <p className="mt-1 text-xs text-white/80">
                Mulai catat pemasukan pertamamu agar alokasi budget langsung terhitung.
              </p>
              <Button size="sm" variant="inverse" className="mt-3" onClick={onAdd}>
                + Tambah Transaksi
              </Button>
            </Card>
          ) : (
            <Card className="p-4 sm:p-5">
              <SectionTitle
                icon={'\u{1F4C8}'}
                title="Ringkasan Cepat"
                subtitle="Aksi singkat untuk bulan ini"
              />
              <div className="space-y-2">
                <Button size="sm" variant="soft" className="w-full" onClick={onAdd}>
                  + Catat Transaksi Baru
                </Button>
                <Button size="sm" variant="soft" className="w-full" onClick={onGoPreset}>
                  Atur Ulang Preset Budget
                </Button>
                <Button size="sm" variant="soft" className="w-full" onClick={onGoBudget}>
                  Tinjau Limit Kategori
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
