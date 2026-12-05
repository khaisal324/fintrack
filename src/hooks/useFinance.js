import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadState, saveState, clearState } from '../lib/storage'
import { buildSampleState } from '../lib/seed'
import { createEmptyState } from '../lib/defaultState'
import { currentMonthKey, monthKey, uid } from '../lib/format'
import { getPreset } from '../lib/presets'
import { normalizeRatios, rebalanceRatios } from '../lib/budget'

/** Tambah metadata sinkron (updatedAt) ke satu record. */
function stamp(record, ts = Date.now()) {
  return { ...record, updatedAt: ts }
}

export function useFinance() {
  /*
   * Install baru → state KOSONG. Data contoh tidak pernah dimuat otomatis;
   * app selalu mulai bersih. Data contoh hanya bisa diisi lewat tombol
   * "Isi Data Contoh" di Pengaturan.
   */
  const [state, setState] = useState(() => {
    const saved = loadState()
    if (saved) return { ...createEmptyState(), ...saved }
    return createEmptyState()
  })
  const [month, setMonth] = useState(currentMonthKey)
  const [theme, setTheme] = useState(() => localStorage.getItem('ft_theme') || 'light')
  /** Berubah setiap ada mutasi — dipakai hook sync untuk memicu push. */
  const [version, setVersion] = useState(0)

  useEffect(() => {
    saveState(state)
  }, [state])

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem('ft_theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])

  /**
   * Semua mutasi melewati helper ini agar updatedAt selalu terisi.
   * `sampleLoaded` dimatikan karena data sudah disentuh user — isinya
   * bukan lagi data contoh murni.
   */
  const mutate = useCallback((fn) => {
    setState((s) => ({ ...fn(s), sampleLoaded: false }))
    setVersion((v) => v + 1)
  }, [])

  /* ----------------------------- Transaksi ------------------------------ */
  const addTransaction = useCallback(
    (tx) => {
      mutate((s) => ({
        ...s,
        transactions: [stamp({ ...tx, id: uid() }), ...s.transactions],
      }))
    },
    [mutate],
  )

  const updateTransaction = useCallback(
    (id, patch) => {
      mutate((s) => ({
        ...s,
        transactions: s.transactions.map((t) =>
          t.id === id ? stamp({ ...t, ...patch, id: t.id, deletedAt: undefined }, Date.now()) : t,
        ),
      }))
    },
    [mutate],
  )

  /**
   * Hapus transaksi dengan tombstone (bukan dihapus langsung), supaya
   * penghapusan ikut tersinkron dan tidak ter-resurrect di perangkat lain.
   */
  const removeTransaction = useCallback(
    (id) => {
      const ts = Date.now()
      mutate((s) => ({
        ...s,
        transactions: s.transactions.map((t) =>
          t.id === id ? { ...t, deletedAt: ts, updatedAt: ts } : t,
        ),
      }))
    },
    [mutate],
  )

  /* ------------------------------- Budget ------------------------------- */
  const setBudget = useCallback(
    (categoryId, limit) => {
      const ts = Date.now()
      mutate((s) => {
        const budgets = { ...s.budgets }
        if (!limit || limit < 0) {
          // Batalkan limit manual -> tombstone supaya cancel ikut tersinkron
          budgets[categoryId] = { limit: 0, updatedAt: ts, deletedAt: ts }
        } else {
          budgets[categoryId] = { limit: Math.round(limit), updatedAt: ts }
        }
        return { ...s, budgets }
      })
    },
    [mutate],
  )

  const setBudgets = useCallback(
    (map) => {
      const ts = Date.now()
      mutate((s) => {
        const budgets = { ...s.budgets }
        for (const [key, value] of Object.entries(map ?? {})) {
          budgets[key] = { limit: Math.round(Number(value) || 0), updatedAt: ts }
        }
        return { ...s, budgets }
      })
    },
    [mutate],
  )

  /* -------------------------------- Goals ------------------------------- */
  const addGoal = useCallback(
    (goal) => {
      mutate((s) => ({ ...s, goals: [stamp({ ...goal, id: uid() }), ...s.goals] }))
    },
    [mutate],
  )

  const updateGoal = useCallback(
    (id, patch) => {
      mutate((s) => ({
        ...s,
        goals: s.goals.map((g) =>
          g.id === id ? stamp({ ...g, ...patch, id: g.id, deletedAt: undefined }) : g,
        ),
      }))
    },
    [mutate],
  )

  const removeGoal = useCallback(
    (id) => {
      const ts = Date.now()
      mutate((s) => ({
        ...s,
        goals: s.goals.map((g) => (g.id === id ? { ...g, deletedAt: ts, updatedAt: ts } : g)),
      }))
    },
    [mutate],
  )

  /* ------------------------------- Preset ------------------------------- */
  const activePreset = useMemo(
    () => getPreset(state.activePresetId, state.customPresets),
    [state.activePresetId, state.customPresets],
  )

  const setActivePreset = useCallback(
    (id) => {
      mutate((s) => ({ ...s, activePresetId: id, activePresetUpdatedAt: Date.now() }))
    },
    [mutate],
  )

  const setPresetConfig = useCallback(
    (presetId, patch) => {
      const ts = Date.now()
      mutate((s) => ({
        ...s,
        presetConfigs: {
          ...s.presetConfigs,
          [presetId]: { ...(s.presetConfigs[presetId] || {}), ...patch, updatedAt: ts },
        },
      }))
    },
    [mutate],
  )

  /**
   * Ubah SATU rasio preset; dua rasio lainnya menyerap selisih secara
   * proporsional sehingga total selalu tepat 100%.
   */
  const adjustRatios = useCallback(
    (presetId, changedKey, newValue) => {
      mutate((s) => {
        const preset = getPreset(presetId, s.customPresets)
        const current = normalizeRatios(preset, s.presetConfigs[presetId] || {})
        const next = rebalanceRatios(current, changedKey, newValue)
        return {
          ...s,
          presetConfigs: {
            ...s.presetConfigs,
            [presetId]: { ...(s.presetConfigs[presetId] || {}), ...next, updatedAt: Date.now() },
          },
        }
      })
    },
    [mutate],
  )

  const addCustomPreset = useCallback(
    (preset) => {
      const item = stamp({ ...preset, id: uid(), type: 'ratio', custom: true })
      mutate((s) => ({ ...s, customPresets: [...s.customPresets, item] }))
      return item
    },
    [mutate],
  )

  const removeCustomPreset = useCallback(
    (id) => {
      const ts = Date.now()
      mutate((s) => ({
        ...s,
        customPresets: s.customPresets.map((p) =>
          p.id === id ? { ...p, deletedAt: ts, updatedAt: ts } : p,
        ),
        activePresetId: s.activePresetId === id ? 'rule-503020' : s.activePresetId,
      }))
    },
    [mutate],
  )

  /* ------------------------------ Data lain ----------------------------- */
  /** Isi data contoh (atas permintaan user). Tidak dipanggil otomatis. */
  const loadSampleData = useCallback(() => {
    clearState()
    setState(buildSampleState())
    setVersion((v) => v + 1)
  }, [])

  /** Kosongkan semua data (lokal + ikut ter-push ke cloud). */
  const clearAll = useCallback(() => {
    clearState()
    setState(createEmptyState())
    setVersion((v) => v + 1)
  }, [])

  /**
   * Dipakai hook sinkronisasi saat akun BARU dibuat: state lokal
   * dikosongkan supaya data contoh (atau data lama) tidak ikut ter-push
   * ke akun yang baru dibuat.
   */
  const resetForNewAccount = useCallback(() => {
    setState(createEmptyState())
    setVersion((v) => v + 1)
  }, [])

  const importState = useCallback(
    (next) => {
      setState({ ...createEmptyState(), ...next, sampleLoaded: false })
      setVersion((v) => v + 1)
    },
    [],
  )

  /** Pasang state hasil merge dari server (dipakai hook sync). */
  const replaceState = useCallback((next) => {
    setState((s) => {
      // Kalau data dari server sudah berisi isi, isi lokal tidak lagi
      // murni data contoh — peringatan "data contoh" dimatikan.
      const remoteHasData =
        (next?.transactions?.length ?? 0) > 0 ||
        (next?.goals?.length ?? 0) > 0 ||
        Object.keys(next?.budgets ?? {}).length > 0
      return {
        ...s,
        ...next,
        sampleLoaded: remoteHasData ? false : s.sampleLoaded,
      }
    })
    setVersion((v) => v + 1)
  }, [])

  const monthTransactions = useMemo(
    () => state.transactions.filter((t) => monthKey(t.date) === month && !t.deletedAt),
    [state.transactions, month],
  )

  const monthIncome = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [monthTransactions],
  )

  const monthExpense = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [monthTransactions],
  )

  const allIncome = useMemo(
    () =>
      state.transactions
        .filter((t) => t.type === 'income' && !t.deletedAt)
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [state.transactions],
  )

  const allExpense = useMemo(
    () =>
      state.transactions
        .filter((t) => t.type === 'expense' && !t.deletedAt)
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [state.transactions],
  )

  return {
    state,
    version,
    setMonth,
    month,
    theme,
    toggleTheme,
    activePreset,
    monthTransactions,
    monthIncome,
    monthExpense,
    allIncome,
    allExpense,
    addTransaction,
    updateTransaction,
    removeTransaction,
    setBudget,
    setBudgets,
    addGoal,
    updateGoal,
    removeGoal,
    setActivePreset,
    setPresetConfig,
    adjustRatios,
    addCustomPreset,
    removeCustomPreset,
    loadSampleData,
    clearAll,
    resetForNewAccount,
    importState,
    replaceState,
  }
}
