import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Header, MobileNav, Sidebar } from './components/Layout'
import { TransactionModal } from './components/TransactionModal'
import { TransactionList } from './components/TransactionList'
import { Dashboard } from './components/Dashboard'
import { PresetManager } from './components/PresetManager'
import { BudgetPanel } from './components/BudgetPanel'
import { Reports } from './components/Reports'
import { Goals } from './components/Goals'
import { SyncBadge } from './components/SyncBadge'
import { SyncPanel } from './components/SyncPanel'
import { DeleteAccountModal } from './components/DeleteAccountModal'
import { Button, Card, Modal, SectionTitle } from './components/ui'
import { useFinance } from './hooks/useFinance'
import { useSync } from './hooks/useSync'
import { computeAllocation, suggestBudgets } from './lib/budget'
import { exportJSON, importJSON } from './lib/storage'
import { formatIDR, shiftMonth } from './lib/format'
import { CATEGORIES, INCOME_CATEGORIES } from './lib/presets'
import { budgetLimits } from './lib/merge'
import { liveCustomPresets, liveGoals, liveTransactions } from './lib/selectors'

const TITLES = {
  dashboard: { title: 'Dashboard', subtitle: 'Ringkasan keuangan dan alokasi budgetmu' },
  transaksi: { title: 'Transaksi', subtitle: 'Catat dan kelola seluruh transaksi harianmu' },
  preset: { title: 'Preset Budget', subtitle: 'Pilih cara mengelola uang yang paling cocok untukmu' },
  budget: { title: 'Budget Kategori', subtitle: 'Atur limit dan amplop per kategori pengeluaran' },
  laporan: { title: 'Laporan', subtitle: 'Analisis pengeluaran, tren, dan ekspor data' },
  target: { title: 'Target Tabungan', subtitle: 'Pantau progres menuju tujuan keuanganmu' },
}

export default function App() {
  const fin = useFinance()
  const [tab, setTab] = useState('dashboard')
  const [txModal, setTxModal] = useState(false)
  const [editingTx, setEditingTx] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [importError, setImportError] = useState('')
  const fileRef = useRef(null)

  const { state, activePreset, month, monthTransactions, monthIncome, monthExpense } = fin

  /* Limits budget dalam bentuk plain (tombstone dibuang). */
  const limits = useMemo(() => budgetLimits(state.budgets), [state.budgets])

  /* State yang tampil harus menyaring record yang sudah dihapus. */
  const visibleGoals = useMemo(() => liveGoals(state.goals), [state.goals])
  const visiblePresets = useMemo(() => liveCustomPresets(state.customPresets), [state.customPresets])
  const visibleTransactions = useMemo(() => liveTransactions(state.transactions), [state.transactions])

  /** Apakah ada data sama sekali di akun/perangkat ini. */
  const hasAnyData =
    visibleTransactions.length > 0 ||
    visibleGoals.length > 0 ||
    Object.keys(limits).length > 0

  /** Toast singkat (mis. "Akun berhasil dihapus"). */
  const toastTimer = useRef(null)
  const showToast = useCallback((message) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 6000)
  }, [])

  const allocation = useMemo(
    () =>
      computeAllocation({
        preset: activePreset,
        config: state.presetConfigs[activePreset.id] || {},
        income: monthIncome,
        expenses: monthTransactions,
        budgets: limits,
      }),
    [activePreset, state.presetConfigs, limits, monthIncome, monthTransactions],
  )

  const balance = monthIncome - monthExpense

  /* ------------------- Sinkronisasi (local-first) ------------------- */
  const handleRemoteState = useCallback(
    (merged) => {
      fin.replaceState(merged)
    },
    [fin],
  )

  /*
   * Dipanggil hook sinkronisasi ketika akun BARU dibuat: state lokal
   * dikosongkan supaya data contoh tidak ikut ter-push ke cloud.
   */
  const handleFreshAccount = useCallback(() => {
    fin.resetForNewAccount()
  }, [fin])

  const sync = useSync({
    state,
    version: fin.version,
    onRemoteState: handleRemoteState,
    onFreshAccount: handleFreshAccount,
  })

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setTxModal(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const openAdd = useCallback(() => {
    setEditingTx(null)
    setTxModal(true)
  }, [])

  const openEdit = useCallback((tx) => {
    setEditingTx(tx)
    setTxModal(true)
  }, [])

  const handleSaveTx = useCallback(
    (tx) => {
      if (editingTx) fin.updateTransaction(editingTx.id, tx)
      else fin.addTransaction(tx)
    },
    [editingTx, fin],
  )

  function handleMonthChange(key, delta) {
    fin.setMonth(shiftMonth(key, delta))
  }

  /* ------------------------------- Export ------------------------------- */
  function exportCSV() {
    const rows = visibleTransactions
      .slice()
      .sort((a, b) => (a.date < b.date ? 1 : -1))
    const header = ['Tanggal', 'Tipe', 'Kategori', 'Nominal', 'Catatan']
    const csv = [
      header.join(';'),
      ...rows.map((t) =>
        [
          t.date,
          t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          (CATEGORIES.find((c) => c.id === t.categoryId)?.name ||
            INCOME_CATEGORIES.find((c) => c.id === t.categoryId)?.name ||
            t.categoryId),
          String(t.amount),
          `"${(t.note || '').replace(/"/g, '""')}"`,
        ].join(';'),
      ),
    ].join('\n')

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fintrack-transaksi-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  function exportJSONFile() {
    const blob = new Blob([exportJSON(state)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `fintrack-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const next = importJSON(String(reader.result))
        fin.importState(next)
        setImportError('')
        setSettingsOpen(false)
      } catch (err) {
        setImportError(err.message || 'File tidak bisa dibaca.')
      }
    }
    reader.onerror = () => setImportError('Gagal membaca file.')
    reader.readAsText(file)
    e.target.value = ''
  }

  function applySuggestedBudgets() {
    const map = suggestBudgets({
      preset: activePreset,
      config: state.presetConfigs[activePreset.id] || {},
      income: monthIncome,
    })
    if (Object.keys(map).length === 0) {
      const per = Math.round(monthIncome / CATEGORIES.length)
      CATEGORIES.forEach((c) => fin.setBudget(c.id, per))
      return
    }
    fin.setBudgets(map)
  }

  const info = TITLES[tab]

  return (
    <div className="flex min-h-screen bg-gradient-to-b from-slate-50 to-slate-100/70 text-slate-800 dark:from-slate-950 dark:to-slate-900/60 dark:text-slate-100">
      <Sidebar
        active={tab}
        onChange={setTab}
        activePreset={activePreset}
        onOpenSync={() => setSyncOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          month={month}
          onMonthChange={handleMonthChange}
          theme={fin.theme}
          onToggleTheme={fin.toggleTheme}
          onAdd={openAdd}
          title={info.title}
          subtitle={info.subtitle}
          syncBadge={
            <SyncBadge
              status={sync.status}
              lastSyncedAt={sync.lastSyncedAt}
              onClick={() => setSyncOpen(true)}
            />
          }
        />

        <main className="flex-1 space-y-5 px-4 py-5 pb-24 sm:px-6 lg:pb-6">
          {tab === 'dashboard' ? (
            <Dashboard
              allocation={allocation}
              activePreset={activePreset}
              monthIncome={monthIncome}
              monthExpense={monthExpense}
              balance={balance}
              goals={visibleGoals}
              hasAnyData={hasAnyData}
              sampleLoaded={Boolean(state.sampleLoaded)}
              onAdd={openAdd}
              onGoBudget={() => setTab('budget')}
              onGoPreset={() => setTab('preset')}
              onLoadSample={() => {
                fin.loadSampleData()
                showToast('Data contoh berhasil diisi.')
              }}
            />
          ) : null}

          {tab === 'transaksi' ? (
            <TransactionList
              transactions={monthTransactions}
              onEdit={openEdit}
              onDelete={fin.removeTransaction}
              onAdd={openAdd}
            />
          ) : null}

          {tab === 'preset' ? (
            <PresetManager
              activePreset={activePreset}
              customPresets={visiblePresets}
              allocation={allocation}
              onSelect={fin.setActivePreset}
              onConfigure={(p) => fin.setActivePreset(p.id)}
              onAddCustom={(p) => {
                const item = fin.addCustomPreset(p)
                fin.setActivePreset(item.id)
              }}
              onDeleteCustom={fin.removeCustomPreset}
              onAdjustRatios={fin.adjustRatios}
            />
          ) : null}

          {tab === 'budget' ? (
            <BudgetPanel
              allocation={allocation}
              budgets={limits}
              onSetBudget={fin.setBudget}
              onSuggest={applySuggestedBudgets}
              activePreset={activePreset}
              monthIncome={monthIncome}
            />
          ) : null}

          {tab === 'laporan' ? (
            <Reports
              transactions={visibleTransactions}
              month={month}
              onExportCSV={exportCSV}
              onExportJSON={exportJSONFile}
              onImportJSON={() => setSettingsOpen(true)}
            />
          ) : null}

          {tab === 'target' ? (
            <Goals
              goals={visibleGoals}
              onAdd={fin.addGoal}
              onUpdate={fin.updateGoal}
              onDelete={fin.removeGoal}
            />
          ) : null}

          <Card className="p-4">
            <SectionTitle
              icon={'\u{2699}\uFE0F'}
              title="Pengaturan & Data"
              subtitle="Kelola data aplikasi, ekspor, dan impor cadangan."
              action={
                <Button size="sm" variant="soft" onClick={() => setSettingsOpen(true)}>
                  Kelola Data
                </Button>
              }
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Total Transaksi
                </p>
                <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {visibleTransactions.length}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Saldo Keseluruhan
                </p>
                <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {formatIDR(fin.allIncome - fin.allExpense)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
                <p className="text-[11px] uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Penyimpanan
                </p>
                <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                  {sync.isConfigured && sync.user ? 'Lokal + Cloud' : 'LocalStorage'}
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {sync.isConfigured && sync.user ? 'Tersinkron antar perangkat' : 'Tersimpan di browser ini'}
                </p>
              </div>
            </div>
          </Card>

          <p className="pb-2 text-center text-[11px] text-slate-400 dark:text-slate-600">
            FinTrack · Aplikasi pengelola keuangan · Tekan{' '}
            <kbd className="rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px] dark:border-slate-600">
              Ctrl+K
            </kbd>{' '}
            untuk tambah transaksi cepat
          </p>
        </main>

        <MobileNav active={tab} onChange={setTab} />
      </div>

      <TransactionModal
        open={txModal}
        onClose={() => setTxModal(false)}
        onSave={handleSaveTx}
        editing={editingTx}
      />

      <SyncPanel
        open={syncOpen}
        onClose={() => setSyncOpen(false)}
        status={sync.status}
        user={sync.user}
        lastSyncedAt={sync.lastSyncedAt}
        isConfigured={sync.isConfigured}
        login={sync.login}
        register={sync.register}
        logout={sync.logout}
        syncNow={sync.syncNow}
        friendlyError={sync.friendlyError}
      />

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Kelola Data"
        subtitle="Cadangkan, pulihkan, atau reset aplikasi."
        footer={
          <Button variant="soft" onClick={() => setSettingsOpen(false)}>
            Tutup
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={exportCSV}
              className="rounded-xl border border-slate-300 p-4 text-left transition hover:border-brand-500 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Export CSV</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Semua transaksi dalam format Excel.
              </p>
            </button>
            <button
              onClick={exportJSONFile}
              className="rounded-xl border border-slate-300 p-4 text-left transition hover:border-brand-500 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Export JSON</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Cadangan lengkap incl. budget, target, preset.
              </p>
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="rounded-xl border border-slate-300 p-4 text-left transition hover:border-brand-500 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Import JSON</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Pulihkan data dari file cadangan.
              </p>
            </button>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Isi data contoh? Transaksi, budget, dan target yang ada sekarang akan diganti.',
                  )
                ) {
                  fin.loadSampleData()
                  setSettingsOpen(false)
                  showToast('Data contoh berhasil diisi.')
                }
              }}
              className="rounded-xl border border-slate-300 p-4 text-left transition hover:border-brand-500 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Isi Data Contoh</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Isi dengan transaksi demo. Data yang ada sekarang akan diganti.
              </p>
            </button>
            <button
              onClick={async () => {
                if (!window.confirm('Hapus semua transaksi, budget, dan target? Tindakan ini tidak bisa dibatalkan.')) return
                try {
                  // Kalau ada akun, data di cloud ikut dihapus — kalau tidak,
                  // merge per-record akan mengembalikan data lama.
                  if (sync.user) await sync.clearCloudData()
                } catch {
                  /* tetap kosongkan lokal walau cloud gagal */
                }
                fin.clearAll()
                setSettingsOpen(false)
                showToast('Semua data sudah dihapus.')
              }}
              className="rounded-xl border border-slate-300 p-4 text-left transition hover:border-brand-500 hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Hapus Semua Data</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Kosongkan transaksi, budget, dan target — di cloud juga kalau kamu login.
              </p>
            </button>
          </div>

          {/* ---------- Area akun ---------- */}
          {sync.user ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-500/25 dark:bg-rose-500/[0.07]">
              <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">Akun</p>
              <p className="mt-0.5 text-xs leading-relaxed text-rose-800/80 dark:text-rose-200/70">
                Sedang login sebagai <b>{sync.user.email}</b>. Menghapus akun akan
                menghapus seluruh data di cloud dan di perangkat ini.
              </p>
              <Button
                variant="danger"
                size="sm"
                className="mt-3"
                onClick={() => {
                  setSettingsOpen(false)
                  setDeleteAccountOpen(true)
                }}
              >
                Hapus Akun &amp; Semua Data
              </Button>
            </div>
          ) : null}

          {importError ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
              {importError}
            </p>
          ) : null}

          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </Modal>

      <DeleteAccountModal
        key={deleteAccountOpen ? 'buka' : 'tutup'}
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        email={sync.user?.email}
        onConfirm={async (password) => {
          await sync.deleteAccount(password)
          // Data di cloud sudah dihapus; bersihkan juga data lokal.
          fin.clearAll()
          setDeleteAccountOpen(false)
          showToast('Akun dan seluruh datanya berhasil dihapus.')
        }}
      />

      {/* Toast */}
      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
          <div className="pointer-events-auto animate-fade-up rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:bg-slate-700">
            {toast}
          </div>
        </div>
      ) : null}
    </div>
  )
}
