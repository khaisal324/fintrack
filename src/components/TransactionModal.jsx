import { useMemo, useState } from 'react'
import { Button, Field, Modal, inputClass } from './ui'
import { CATEGORIES, INCOME_CATEGORIES } from '../lib/presets'
import { formatIDR, parseAmount } from '../lib/format'

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function TransactionForm({ editing, onSave, onClose }) {
  const [type, setType] = useState(editing?.type ?? 'expense')
  const [amount, setAmount] = useState(editing ? String(editing.amount ?? '') : '')
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? 'makanan')
  const [date, setDate] = useState(editing?.date ?? today())
  const [note, setNote] = useState(editing?.note ?? '')
  const [error, setError] = useState('')

  const options = useMemo(
    () => (type === 'income' ? INCOME_CATEGORIES : CATEGORIES),
    [type],
  )

  const parsed = parseAmount(amount)

  function handleSubmit(e) {
    e.preventDefault()
    if (!parsed || parsed <= 0) {
      setError('Nominal harus lebih dari 0.')
      return
    }
    if (!date) {
      setError('Tanggal wajib diisi.')
      return
    }
    onSave({ type, amount: parsed, categoryId, date, note: note.trim() })
    onClose()
  }

  return (
    <form id="tx-form" onSubmit={handleSubmit} className="space-y-4">
      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Tipe
        </span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'expense', label: '\u{1F4B3} Pengeluaran' },
            { id: 'income', label: '\u{1F4B8} Pemasukan' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setType(t.id)
                setCategoryId(t.id === 'income' ? 'gaji' : 'makanan')
              }}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                type === t.id
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <Field
        label="Nominal (Rp)"
        required
        hint={parsed ? `Terbaca: ${formatIDR(parsed)}` : 'Masukkan angka saja, misal 25000'}
      >
        <input
          inputMode="numeric"
          autoFocus
          className={inputClass}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            setError('')
          }}
          placeholder="0"
        />
      </Field>

      <Field label="Kategori" required>
        <select
          className={inputClass}
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          {options.map((c) => (
            <option key={c.id} value={c.id}>
              {c.icon ? `${c.icon} ` : ''}
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <Field label="Tanggal" required>
        <input
          type="date"
          className={inputClass}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </Field>

      <Field label="Catatan" hint="Opsional — membantu kamu mengingat transaksi ini.">
        <input
          className={inputClass}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="misal Belanja bulanan supermarket"
          maxLength={120}
        />
      </Field>

      {error ? (
        <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
          {error}
        </p>
      ) : null}
    </form>
  )
}

export function TransactionModal({ open, onClose, onSave, editing }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit Transaksi' : 'Tambah Transaksi'}
      subtitle="Catat pemasukan atau pengeluaran harianmu."
      footer={
        <>
          <Button variant="soft" onClick={onClose}>
            Batal
          </Button>
          <Button onClick={() => document.getElementById('tx-form')?.requestSubmit()}>
            {editing ? 'Simpan Perubahan' : 'Simpan Transaksi'}
          </Button>
        </>
      }
    >
      {open ? (
        <TransactionForm key={editing?.id ?? 'new'} editing={editing} onSave={onSave} onClose={onClose} />
      ) : null}
    </Modal>
  )
}
