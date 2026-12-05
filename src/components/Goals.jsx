import { useState } from 'react'
import { Badge, Button, Card, EmptyState, Field, Modal, ProgressBar, SectionTitle, inputClass } from './ui'
import { formatDate, formatIDR, parseAmount, pct } from '../lib/format'

export function Goals({ goals, onAdd, onUpdate, onDelete }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [name, setName] = useState('')
  const [target, setTarget] = useState('')
  const [saved, setSaved] = useState('')
  const [deadline, setDeadline] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  function openCreate() {
    setEditing(null)
    setName('')
    setTarget('')
    setSaved('0')
    setDeadline('')
    setNote('')
    setError('')
    setOpen(true)
  }

  function openEdit(g) {
    setEditing(g)
    setName(g.name)
    setTarget(String(g.target))
    setSaved(String(g.saved))
    setDeadline(g.deadline || '')
    setNote(g.note || '')
    setError('')
    setOpen(true)
  }

  function submit(e) {
    e.preventDefault()
    if (!name.trim()) {
      setError('Nama target wajib diisi.')
      return
    }
    const t = parseAmount(target)
    if (!t) {
      setError('Target nominal harus lebih dari 0.')
      return
    }
    const s = parseAmount(saved)
    const payload = {
      name: name.trim(),
      target: t,
      saved: Math.min(s, t),
      deadline: deadline || '',
      note: note.trim(),
    }
    if (editing) onUpdate(editing.id, payload)
    else onAdd(payload)
    setOpen(false)
  }

  const totalTarget = goals.reduce((s, g) => s + (Number(g.target) || 0), 0)
  const totalSaved = goals.reduce((s, g) => s + (Number(g.saved) || 0), 0)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total Target
          </p>
          <p className="mt-2 text-lg font-bold text-slate-800 dark:text-slate-100">{formatIDR(totalTarget)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Total Terkumpul
          </p>
          <p className="mt-2 text-lg font-bold text-emerald-600 dark:text-emerald-400">{formatIDR(totalSaved)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
            Progres Keseluruhan
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-lg font-bold text-brand-600 dark:text-brand-400">
              {pct(totalSaved, totalTarget)}%
            </span>
            <ProgressBar percent={pct(totalSaved, totalTarget)} tone="brand" className="flex-1" />
          </div>
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          icon={'\u{1F3AF}'}
          title="Target Tabungan"
          subtitle="Sinking fund — dikumpulkan untuk tujuan tertentu"
          action={
            <Button size="sm" onClick={openCreate}>
              + Target Baru
            </Button>
          }
        />

        {goals.length === 0 ? (
          <EmptyState
            icon={'\u{1F3AF}'}
            title="Belum ada target tabungan"
            desc="Buat target seperti dana darurat, renovate, atau Folk. Tabungan berjalan lebih fokus bila punya tujuan jelas."
            action={<Button onClick={openCreate}>+ Buat Target</Button>}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {goals.map((g) => {
              const p = pct(g.saved, g.target)
              const remaining = Math.max(0, (Number(g.target) || 0) - (Number(g.saved) || 0))
              return (
                <div
                  key={g.id}
                  className="rounded-2xl border border-slate-200 p-4 transition hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
                >
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                        {g.name}
                      </p>
                      {g.deadline ? (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          Target waktu: {formatDate(g.deadline)}
                        </p>
                      ) : null}
                    </div>
                    <Badge tone={p >= 100 ? 'green' : p >= 50 ? 'blue' : 'slate'}>{p}%</Badge>
                  </div>

                  <ProgressBar percent={p} tone={p >= 100 ? 'brand' : 'auto'} height="h-2.5" />

                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-sm font-bold text-brand-600 dark:text-brand-400">
                      {formatIDR(g.saved)}
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      dari {formatIDR(g.target)}
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    {p >= 100
                      ? 'Target tercapai! 🎉'
                      : `Perlu ${formatIDR(remaining)} lagi`}
                  </p>

                  {g.note ? (
                    <p className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      {g.note}
                    </p>
                  ) : null}

                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="soft" onClick={() => openEdit(g)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onDelete(g.id)}
                      className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                    >
                      Hapus
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit Target' : 'Buat Target Tabungan'}
        subtitle="Tentukan nominal target dan progres yang sudah terkumpul."
        footer={
          <>
            <Button variant="soft" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button onClick={submit}>{editing ? 'Simpan Perubahan' : 'Buat Target'}</Button>
          </>
        }
      >
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nama Target" required>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
              placeholder="misal Dana Darurat 3 Bulan"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nominal Target (Rp)" required>
              <input
                inputMode="numeric"
                className={inputClass}
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value)
                  setError('')
                }}
                placeholder="15000000"
              />
            </Field>
            <Field label="Sudah Terkumpul (Rp)">
              <input
                inputMode="numeric"
                className={inputClass}
                value={saved}
                onChange={(e) => setSaved(e.target.value)}
                placeholder="0"
              />
            </Field>
          </div>

          <Field label="Target Waktu" hint="Opsional — membantu memonitor urgensi target.">
            <input
              type="date"
              className={inputClass}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </Field>

          <Field label="Catatan" hint="Opsional">
            <input
              className={inputClass}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="misal Target 3x pengeluaran bulanan"
              maxLength={140}
            />
          </Field>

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
