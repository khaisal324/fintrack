import { useState } from 'react'
import { Badge, Button, Field, Modal, inputClass } from './ui'
import { SYNC_STATUS } from '../hooks/useSync'

function formatWhen(ts) {
  if (!ts) return '-'
  return new Date(ts).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

/**
 * Panel pengaturan sinkronisasi.
 * Berisi: status, login/register, logout, sinkron manual, info akun.
 */
export function SyncPanel({
  open,
  onClose,
  status,
  user,
  lastSyncedAt,
  isConfigured,
  login,
  register,
  logout,
  syncNow,
  friendlyError,
}) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState('')
  const [notice, setNotice] = useState('')

  async function handleSubmit(e) {
    e?.preventDefault()
    setLocalError('')
    setNotice('')

    if (!email.trim() || !password) {
      setLocalError('Email dan password wajib diisi.')
      return
    }
    if (password.length < 6) {
      setLocalError('Password minimal 6 karakter.')
      return
    }

    setBusy(true)
    try {
      if (mode === 'register') {
        const data = await register(email, password)
        if (data?.session) {
          setNotice('Akun dibuat & berhasil masuk. Data kamu akan disinkronkan otomatis.')
          setPassword('')
        } else {
          setNotice(
            'Akun dibuat. Buka link konfirmasi di email kamu, lalu kembali ke sini untuk masuk.',
          )
          setMode('login')
          setPassword('')
        }
      } else {
        await login(email, password)
        setNotice('Berhasil masuk. Menyinkronkan data…')
        setPassword('')
      }
    } catch (err) {
      setLocalError(friendlyError ? friendlyError(err) : err?.message || 'Terjadi kesalahan.')
    } finally {
      setBusy(false)
    }
  }

  async function handleSyncNow() {
    setBusy(true)
    setLocalError('')
    try {
      await syncNow()
      setNotice('Sinkronisasi selesai.')
    } catch (err) {
      setLocalError(err?.message || 'Gagal menyinkronkan.')
    } finally {
      setBusy(false)
    }
  }

  const signedIn = Boolean(user)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Sinkronisasi Lintas Perangkat"
      subtitle="Data tersimpan di perangkat ini, lalu disalin ke perangkat lain secara otomatis."
      size="md"
      footer={
        <>
          <Button variant="soft" onClick={onClose}>
            Tutup
          </Button>
          {signedIn ? (
            <Button onClick={handleSyncNow} disabled={busy}>
              {busy ? 'Memproses…' : 'Sinkronkan Sekarang'}
            </Button>
          ) : null}
        </>
      }
    >
      {!isConfigured ? (
        <div className="space-y-3">
          <div className="rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="font-semibold">Sinkronisasi belum dikonfigurasi.</p>
            <p className="mt-1">
              Aplikasi tetap berjalan penuh dalam mode lokal — semua fitur tetap berfungsi,
              data tetap tersimpan di browser ini. Untuk mengaktifkan sinkronisasi
              lintas perangkat, isi environment variable berikut lalu build ulang:
            </p>
            <ul className="mt-2 list-inside list-disc space-y-0.5 font-mono text-[11px]">
              <li>VITE_SUPABASE_URL=https://xxxx.supabase.co</li>
              <li>VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...</li>
              <li className="opacity-70">(atau VITE_SUPABASE_ANON_KEY=eyJ...)</li>
            </ul>
            <p className="mt-2">
              Panduan lengkap ada di folder <code className="font-mono">supabase/</code> pada repo
              (file <code className="font-mono">supabase/README.md</code>).
            </p>
          </div>
        </div>
      ) : signedIn ? (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3 rounded-xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                Masuk sebagai {user.email}
              </p>
              <p className="mt-0.5 text-xs text-emerald-700/80 dark:text-emerald-200/70">
                Data di perangkat ini disinkronkan otomatis dengan akun ini.
              </p>
            </div>
            <Badge tone="green">Aktif</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Status
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {status === SYNC_STATUS.SYNCING
                  ? 'Menyinkronkan…'
                  : status === SYNC_STATUS.SYNCED
                    ? 'Tersinkron'
                    : status === SYNC_STATUS.OFFLINE
                      ? 'Offline (data lokal aman)'
                      : status === SYNC_STATUS.ERROR
                        ? 'Terjadi kesalahan'
                        : 'Menunggu'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Terakhir sinkron
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                {formatWhen(lastSyncedAt)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
            <p className="font-medium text-slate-600 dark:text-slate-300">Cara kerjanya</p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5">
              <li>Setiap perubahan dicatat di perangkat ini lalu dikirim ke server.</li>
              <li>Perubahan dari perangkat lain ditarik otomatis (realtime + polling 60 detik).</li>
              <li>Kalau ada konflik, data versi terbaru per transaksi yang dipertahankan.</li>
              <li>Saat offline, aplikasi tetap berfungsi normal dan kirim ulang otomatis.</li>
            </ul>
          </div>

          <Button
            variant="ghost"
            className="w-full text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15"
            onClick={async () => {
              await logout()
              setNotice('Kamu sudah keluar. Data di perangkat ini tetap ada.')
            }}
          >
            Keluar dari Akun
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'login', label: 'Masuk' },
              { id: 'register', label: 'Daftar' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id)
                  setLocalError('')
                  setNotice('')
                }}
                className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  mode === m.id
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <Field label="Email" required>
            <input
              type="email"
              autoComplete="email"
              className={inputClass}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setLocalError('')
              }}
              placeholder="kamu@email.com"
            />
          </Field>

          <Field
            label="Password"
            required
            hint={mode === 'register' ? 'Minimal 6 karakter.' : undefined}
          >
            <input
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className={inputClass}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setLocalError('')
              }}
              placeholder="••••••••"
            />
          </Field>

          {mode === 'register' ? (
            <p className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              Akun disimpan di server Supabase milikmu. Untuk pemakaian pribadi,
              sebaiknya nonaktifkan “Confirm email” di Supabase Dashboard agar
              pendaftaran langsung masuk tanpa harus klik link konfirmasi email.
            </p>
          ) : null}

          {localError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {localError}
            </p>
          ) : null}
          {notice ? (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              {notice}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Memproses…' : mode === 'register' ? 'Buat Akun' : 'Masuk'}
          </Button>

          <p className="text-center text-[11px] text-slate-400">
            Belum punya akun? Pilih “Daftar” di atas.
          </p>
        </form>
      )}

      {notice && signedIn ? (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          {notice}
        </p>
      ) : null}
    </Modal>
  )
}
