import { useCallback, useEffect, useMemo, useState } from 'react'
import { loadState, saveState, clearState } from '../lib/storage'
import { buildSeedBudgets, buildSeedGoals, buildSeedTransactions } from '../lib/seed'
import { currentMonthKey, monthKey, uid } from '../lib/format'
import { getPreset } from '../lib/presets'
import { normalizeRatios, rebalanceRatios } from '../lib/budget'

const DEFAULT_STATE = {
  transactions: [],
  budgets: {},
  goals: [],
  customPresets: [],
  activePresetId: 'rule-503020',
  presetConfigs: {},
  seeded: false,
}

export function useFinance() {
  const [state, setState] = useState(() => {
    const saved = loadState()
    if (saved) return { ...DEFAULT_STATE, ...saved }
    return {
      ...DEFAULT_STATE,
      transactions: buildSeedTransactions(),
      budgets: buildSeedBudgets(),
      goals: buildSeedGoals(),
      seeded: true,
    }
  })
  const [month, setMonth] = useState(currentMonthKey)
  const [theme, setTheme] = useState(() => localStorage.getItem('ft_theme') || 'light')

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

  /* ----------------------------- Transaksi ------------------------------ */
  const addTransaction = useCallback((tx) => {
    setState((s) => ({
      ...s,
      transactions: [{ ...tx, id: uid() }, ...s.transactions],
    }))
  }, [])

  const updateTransaction = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      transactions: s.transactions.map((t) => (t.id === id ? { ...t, ...patch, id: t.id } : t)),
    }))
  }, [])

  const removeTransaction = useCallback((id) => {
    setState((s) => ({ ...s, transactions: s.transactions.filter((t) => t.id !== id) }))
  }, [])

  /* ------------------------------- Budget ------------------------------- */
  const setBudget = useCallback((categoryId, limit) => {
    setState((s) => {
      const budgets = { ...s.budgets }
      if (!limit || limit < 0) delete budgets[categoryId]
      else budgets[categoryId] = Math.round(limit)
      return { ...s, budgets }
    })
  }, [])

  const setBudgets = useCallback((map) => {
    setState((s) => ({ ...s, budgets: { ...s.budgets, ...map } }))
  }, [])

  /* -------------------------------- Goals ------------------------------- */
  const addGoal = useCallback((goal) => {
    setState((s) => ({ ...s, goals: [{ ...goal, id: uid() }, ...s.goals] }))
  }, [])

  const updateGoal = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      goals: s.goals.map((g) => (g.id === id ? { ...g, ...patch, id: g.id } : g)),
    }))
  }, [])

  const removeGoal = useCallback((id) => {
    setState((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== id) }))
  }, [])

  /* ------------------------------- Preset ------------------------------- */
  const activePreset = useMemo(
    () => getPreset(state.activePresetId, state.customPresets),
    [state.activePresetId, state.customPresets],
  )

  const setActivePreset = useCallback((id) => {
    setState((s) => ({ ...s, activePresetId: id }))
  }, [])

  const setPresetConfig = useCallback((presetId, patch) => {
    setState((s) => ({
      ...s,
      presetConfigs: {
        ...s.presetConfigs,
        [presetId]: { ...(s.presetConfigs[presetId] || {}), ...patch },
      },
    }))
  }, [])

  /**
   * Ubah SATU rasio preset; dua rasio lainnya menyerap selisih secara
   * proporsional sehingga total selalu tepat 100%.
   */
  const adjustRatios = useCallback((presetId, changedKey, newValue) => {
    setState((s) => {
      const preset = getPreset(presetId, s.customPresets)
      const current = normalizeRatios(preset, s.presetConfigs[presetId] || {})
      const next = rebalanceRatios(current, changedKey, newValue)
      return {
        ...s,
        presetConfigs: {
          ...s.presetConfigs,
          [presetId]: { ...(s.presetConfigs[presetId] || {}), ...next },
        },
      }
    })
  }, [])

  const addCustomPreset = useCallback((preset) => {
    const item = { ...preset, id: uid(), type: 'ratio', custom: true }
    setState((s) => ({ ...s, customPresets: [...s.customPresets, item] }))
    return item
  }, [])

  const removeCustomPreset = useCallback((id) => {
    setState((s) => ({
      ...s,
      customPresets: s.customPresets.filter((p) => p.id !== id),
      activePresetId: s.activePresetId === id ? 'rule-503020' : s.activePresetId,
    }))
  }, [])

  /* ------------------------------ Data lain ----------------------------- */
  const resetData = useCallback(() => {
    clearState()
    setState({
      ...DEFAULT_STATE,
      transactions: buildSeedTransactions(),
      budgets: buildSeedBudgets(),
      goals: buildSeedGoals(),
      seeded: true,
    })
  }, [])

  const clearAll = useCallback(() => {
    clearState()
    setState({ ...DEFAULT_STATE, seeded: true })
  }, [])

  const importState = useCallback((next) => {
    setState({ ...DEFAULT_STATE, ...next, seeded: true })
  }, [])

  const monthTransactions = useMemo(
    () => state.transactions.filter((t) => monthKey(t.date) === month),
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
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [state.transactions],
  )

  const allExpense = useMemo(
    () =>
      state.transactions
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [state.transactions],
  )

  return {
    state,
    month,
    setMonth,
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
    resetData,
    clearAll,
    importState,
  }
}
