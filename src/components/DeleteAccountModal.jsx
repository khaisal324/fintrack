import { useState } from 'react'
import { Button, Field, Modal, inputClass } from './ui'

/**
 * Modal hapus akun — 2 tahap.
 *
 * Tahap 1: jelaskan konsekuensinya (data cloud, data lokal, akun dinonaktifkan).
 * Tahap 2: user mengetik password akun sebagai konfirmasi, supaya tidak ada
 * yang terhapus karena klik tak sengaja.
 *
 * Password diverifikasi ulang di server sebelum data dihapus.
 *
 * CATATAN: komponen ini di-*remount* oleh induknya lewat `key` setiap kali
 * dibuka, jadi state di sini selalu mulai bersih tanpa perlu effect.
 */
export function DeleteAccountModal({
  open,
  onClose,
  email,
  onConfirm,
}) {
  const [step, setStep] = useState(1)
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function goToStep(next) {
    setError('')
    setStep(next)
  }

  async function handleConfirm() {
    if (!password) {
      setError('Masukkan password akun dulu.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onConfirm(password)
    } catch (err) {
      setError(err?.message || 'Gagal menghapus akun.')
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={busy ? () => {} : onClose}
      title={step === 1 ? 'Hapus Akun & Semua Data' : 'Konfirmasi dengan Password'}
      subtitle={
        step === 1
          ? 'Tindakan ini tidak bisa dibatalkan.'
          : `Ketik password akun${email ? ` (${email})` : ''} untuk melanjutkan.`
      }
      footer={
        step === 1 ? (
          <>
            <Button variant="soft" onClick={onClose}>
              Batal
            </Button>
            <Button variant="danger" onClick={() => goToStep(2)}>
              Lanjut Hapus
            </Button>
          </>
        ) : (
          <>
            <Button variant="soft" onClick={() => goToStep(1)} disabled={busy}>
              Kembali
            </Button>
            <Button variant="danger" onClick={handleConfirm} disabled={busy}>
              {busy ? 'Menghapus…' : 'Hapus Permanen'}
            </Button>
          </>
        )
      }
    >
      {step === 1 ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
            <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
              Yang akan dihapus
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-rose-800/90 dark:text-rose-200/80">
              <li className="flex gap-2">
                <span aria-hidden="true">•</span>
                <span>
                  <b>Seluruh data di cloud</b> — transaksi, budget, target, dan preset
                  yang tersimpan di akun ini.
                </span>
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">•</span>
                <span>
                  <b>Seluruh data di perangkat ini</b> — termasuk data yang belum
                  sempat tersinkron.
                </span>
              </li>
              <li className="flex gap-2">
                <span aria-hidden="true">•</span>
                <span>
                  <b>Akun dinonaktifkan</b> — tidak bisa login lagi. Kamu bisa
                  mendaftar ulang dengan email yang sama untuk mulai dari nol.
                </span>
              </li>
            </ul>
          </div>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Tip: export JSON dulu dari <b>Kelola Data</b> kalau ingin menyimpan
            cadangan sebelum menghapus.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Password akun" hint="Password ini dipakai hanya untuk konfirmasi, lalu data dihapus.">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={inputClass}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirm()
              }}
            />
          </Field>

          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  )
}
