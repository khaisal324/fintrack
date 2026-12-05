const KEY = 'ft_state_v1'
const SETTINGS_KEY = 'ft_settings_v1'

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return parsed
  } catch (err) {
    console.warn('[finance-tracker] gagal membaca storage:', err)
    return null
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    return true
  } catch (err) {
    console.warn('[finance-tracker] gagal menyimpan storage:', err)
    return false
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY)
    localStorage.removeItem(SETTINGS_KEY)
  } catch (err) {
    console.warn('[finance-tracker] gagal membersihkan storage:', err)
  }
}

export function exportJSON(state) {
  return JSON.stringify(state, null, 2)
}

export function importJSON(text) {
  const parsed = JSON.parse(text)
  if (!parsed || typeof parsed !== 'object') throw new Error('Format JSON tidak valid.')
  if (!Array.isArray(parsed.transactions)) throw new Error('Data transaksi tidak ditemukan pada JSON.')
  return {
    transactions: parsed.transactions ?? [],
    budgets: parsed.budgets ?? {},
    goals: parsed.goals ?? [],
    customPresets: parsed.customPresets ?? [],
    activePresetId: parsed.activePresetId ?? 'rule-503020',
    presetConfigs: parsed.presetConfigs ?? {},
    seeded: parsed.seeded ?? false,
  }
}
