import { SYNC_STATUS } from '../hooks/useSync'

const CONFIG = {
  [SYNC_STATUS.NOT_CONFIGURED]: { label: 'Mode Lokal', dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400' },
  [SYNC_STATUS.SIGNED_OUT]: { label: 'Belum Masuk', dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400' },
  [SYNC_STATUS.SYNCING]: { label: 'Menyinkronkan…', dot: 'bg-amber-400 animate-pulse', text: 'text-amber-600 dark:text-amber-400' },
  [SYNC_STATUS.SYNCED]: { label: 'Tersinkron', dot: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' },
  [SYNC_STATUS.OFFLINE]: { label: 'Offline', dot: 'bg-slate-400', text: 'text-slate-500 dark:text-slate-400' },
  [SYNC_STATUS.ERROR]: { label: 'Gagal Sinkron', dot: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' },
}

/**
 * Badge status sinkronisasi di header.
 * Kalau diklik → buka panel pengaturan sinkron.
 */
export function SyncBadge({ status, lastSyncedAt, onClick }) {
  const cfg = CONFIG[status] ?? CONFIG[SYNC_STATUS.SIGNED_OUT]

  const title = (() => {
    if (status === SYNC_STATUS.NOT_CONFIGURED) {
      return 'Sinkronisasi belum dikonfigurasi — aplikasi berjalan penuh dalam mode lokal.'
    }
    if (lastSyncedAt) {
      const time = new Date(lastSyncedAt).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      })
      return `Terakhir sinkron: ${time}`
    }
    return cfg.label
  })()

  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={`Status sinkronisasi: ${cfg.label}. Klik untuk pengaturan.`}
      className={`flex items-center gap-1.5 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-medium transition hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800 ${cfg.text}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      <span className="hidden sm:inline">{cfg.label}</span>
    </button>
  )
}
