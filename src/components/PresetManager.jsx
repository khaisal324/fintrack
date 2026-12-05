import { useMemo, useState } from 'react'
import { Badge, Button, Card, Field, Modal, ProgressBar, SectionTitle, inputClass } from './ui'
import { BUILTIN_PRESETS, PRESET_TYPE_LABEL } from '../lib/presets'
import { formatIDR } from '../lib/format'

function RatiosBar({ ratios }) {
  const total = ratios.needs + ratios.wants + ratios.savings || 1
  const seg = (v) => `${(v / total) * 100}%`
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <div style={{ width: seg(ratios.needs) }} className="bg-sky-500" title={`Kebutuhan ${ratios.needs}%`} />
      <div style={{ width: seg(ratios.wants) }} className="bg-amber-500" title={`Keinginan ${ratios.wants}%`} />
      <div style={{ width: seg(ratios.savings) }} className="bg-emerald-500" title={`Tabungan ${ratios.savings}%`} />
    </div>
  )
}

export function PresetCard({ preset, active, allocation, onSelect, onConfigure, onDelete, custom }) {
  const isRatio = preset.type === 'ratio' || preset.type === 'pay-first'
  const ratios = allocation?.ratios
  const groupBudgets = allocation?.groups

  return (
    <Card
      className={`relative flex flex-col p-4 transition ${
        active
          ? 'border-brand-500 ring-2 ring-brand-500/25 dark:border-brand-400'
          : 'hover:border-slate-300 dark:hover:border-slate-600'
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-lg dark:bg-slate-700">
            {preset.icon || '\u{1F3AF}'}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{preset.name}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{preset.tagline}</p>
          </div>
        </div>
        {active ? <Badge tone="brand">Aktif</Badge> : null}
      </div>

      {isRatio && ratios ? (
        <div className="mb-3">
          <RatiosBar ratios={ratios} />
          <div className="mt-1.5 flex justify-between text-[10px] font-medium text-slate-500 dark:text-slate-400">
            <span>Needs {ratios.needs}%</span>
            <span>Wants {ratios.wants}%</span>
            <span>Savings {ratios.savings}%</span>
          </div>
        </div>
      ) : null}

      {active && groupBudgets ? (
        <div className="mb-3 space-y-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          {groupBudgets.map((g) => (
            <div key={g.key}>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600 dark:text-slate-300">{g.label}</span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  {formatIDR(g.spent)} / {formatIDR(g.budget)}
                </span>
              </div>
              <ProgressBar percent={g.percent} height="h-1.5" />
            </div>
          ))}
        </div>
      ) : null}

      <p className="mb-3 line-clamp-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {preset.description}
      </p>

      <div className="mt-auto flex items-center gap-2">
        {active ? (
          <Badge tone="green">Sedang dipakai</Badge>
        ) : (
          <Button size="sm" onClick={onSelect}>
            Pakai Preset Ini
          </Button>
        )}
        {preset.type === 'pay-first' || preset.type === 'envelope' || preset.type === 'zero' || custom ? (
          <Button size="sm" variant="soft" onClick={onConfigure}>
            Atur
          </Button>
        ) : null}
        {custom ? (
          <Button size="sm" variant="dangerGhost" onClick={onDelete}>
            Hapus
          </Button>
        ) : null}
      </div>
    </Card>
  )
}

export function PresetManager({
  activePreset,
  customPresets,
  allocation,
  onSelect,
  onConfigure,
  onAddCustom,
  onDeleteCustom,
  onAdjustRatios,
}) {
  const [builderOpen, setBuilderOpen] = useState(false)
  const [name, setName] = useState('')
  const [needs, setNeeds] = useState(50)
  const [wants, setWants] = useState(30)
  const [savings, setSavings] = useState(20)
  const [error, setError] = useState('')

  const all = useMemo(() => [...BUILTIN_PRESETS, ...customPresets], [customPresets])

  function saveBuilder(e) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Nama preset wajib diisi.')
      return
    }
    const sum = needs + wants + savings
    if (sum !== 100) {
      setError(`Total rasio harus 100% (sekarang ${sum}%).`)
      return
    }
    onAddCustom({
      name: name.trim(),
      tagline: `${needs}% kebutuhan · ${wants}% keinginan · ${savings}% tabungan`,
      description: 'Preset kustom buatanmu. Atur rasio sesuai kondisi keuangan pribadimu.',
      ratios: { needs, wants, savings },
    })
    setName('')
    setNeeds(50)
    setWants(30)
    setSavings(20)
    setError('')
    setBuilderOpen(false)
  }

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={'\u{1F3AF}'}
          title="Preset Pengelolaan Uang"
          subtitle="Pilih satu gaya alokasi. Semua angka budget dihitung otomatis dari pemasukanmu."
          action={
            <Button size="sm" onClick={() => setBuilderOpen(true)}>
              + Preset Kustom
            </Button>
          }
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {all.map((p) => (
            <PresetCard
              key={p.id}
              preset={p}
              custom={!!p.custom}
              active={activePreset.id === p.id}
              allocation={allocation}
              onSelect={() => onSelect(p.id)}
              onConfigure={() => onConfigure(p)}
              onDelete={() => onDeleteCustom(p.id)}
            />
          ))}
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={'\u{1F39B}'}
          title="Rasio Aktif"
          subtitle={`Preset: ${activePreset.name} · ${PRESET_TYPE_LABEL[activePreset.type] || 'Aturan'}`}
        />

        {activePreset.type === 'envelope' || activePreset.type === 'zero' ? (
          <div className="rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">Preset ini memakai limit per kategori.</p>
            <p className="mt-1">
              {activePreset.type === 'zero'
                ? 'Zero-Based Budgeting: alokasi tiap kategori diatur manual di tab "Budget Kategori" sampai totalnya sama dengan pemasukan (sisa nol).'
                : 'Envelope Method: tiap kategori punya amplop dengan limit sendiri. Go ke tab "Budget Kategori" untuk mengatur nominal amplop.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { key: 'needs', label: 'Kebutuhan', editable: activePreset.type !== 'pay-first' },
              { key: 'wants', label: 'Keinginan', editable: activePreset.type !== 'pay-first' },
              { key: 'savings', label: 'Tabungan', editable: true },
            ].map((r) => (
              <div key={r.key} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {r.label}
                </p>
                <div className="mt-2 flex items-baseline gap-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    disabled={!r.editable}
                    value={allocation?.ratios?.[r.key] ?? 0}
                    onChange={(e) =>
                      onAdjustRatios(activePreset.id, r.key, Number(e.target.value) || 0)
                    }
                    className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-lg font-bold text-slate-800 outline-none focus:border-brand-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-700/60 dark:disabled:text-slate-500"
                  />
                  <span className="text-sm font-medium text-slate-500">%</span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {formatIDR(((allocation?.totalIncome || 0) * (allocation?.ratios?.[r.key] || 0)) / 100)}
                </p>
                {!r.editable ? (
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    Diturunkan otomatis dari rasio tabungan.
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {activePreset.type !== 'envelope' && activePreset.type !== 'zero' ? (
          <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">
            Total rasio selalu dijaga 100%. Saat satu rasio diubah, dua rasio
            lainnya menyesuaikan secara proporsional.
          </p>
        ) : null}
      </Card>

      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Buat Preset Kustom"
        subtitle="Tentukan rasio alokasi sesuai aturanmu sendiri. Totalnya wajib 100%."
        footer={
          <>
            <Button variant="soft" onClick={() => setBuilderOpen(false)}>
              Batal
            </Button>
            <Button onClick={saveBuilder}>Simpan Preset</Button>
          </>
        }
      >
        <form onSubmit={saveBuilder} className="space-y-4">
          <Field label="Nama Preset" required>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
              placeholder="misal Aturan Keluarga"
            />
          </Field>

          {[
            { key: 'needs', label: 'Kebutuhan (%)' },
            { key: 'wants', label: 'Keinginan (%)' },
            { key: 'savings', label: 'Tabungan & Investasi (%)' },
          ].map((r) => (
            <Field key={r.key} label={r.label}>
              <input
                type="number"
                min="0"
                max="100"
                className={inputClass}
                value={r.key === 'needs' ? needs : r.key === 'wants' ? wants : savings}
                onChange={(e) => {
                  const v = Number(e.target.value) || 0
                  if (r.key === 'needs') setNeeds(v)
                  if (r.key === 'wants') setWants(v)
                  if (r.key === 'savings') setSavings(v)
                  setError('')
                }}
              />
            </Field>
          ))}

          <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Total: <span className="font-bold">{needs + wants + savings}%</span>
            {needs + wants + savings === 100 ? (
              <span className="ml-1 text-emerald-600 dark:text-emerald-400">✓ valid</span>
            ) : (
              <span className="ml-1 text-rose-600 dark:text-rose-400">harus 100%</span>
            )}
          </div>

          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {error}
            </p>
          ) : null}
        </form>
      </Modal>
    </div>
  )
}
