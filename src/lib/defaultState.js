/**
 * Bentuk state FinTrack yang kanonik.
 *
 * PENTING: `normalizeShape()` di `merge.js` TIDAK menyertakan field
 * `sampleLoaded` — field itu murni lokal (tidak pernah ikut ke server),
 * sama seperti `seeded` sebelumnya.
 *
 * `createEmptyState()` dipakai di banyak tempat (install baru, reset,
 * akun baru) sehingga bentuknya dijamin identik — itu yang membuat
 * `stateSignature()` stabil dan tidak memicu push sia-sia.
 */

/** State kosong — app starts clean, tanpa data contoh. */
export function createEmptyState() {
  return {
    transactions: [],
    budgets: {},
    goals: [],
    customPresets: [],
    activePresetId: 'rule-503020',
    activePresetUpdatedAt: 0,
    presetConfigs: {},
    /** true kalau isi state ini adalah data contoh (bukan milik user). */
    sampleLoaded: false,
  }
}

/**
 * True kalau state kosong total (belum ada transaksi/budget/target).
 * Dipakai untuk deteksi "akun baru" saat daftar.
 */
export function isEmptyState(state) {
  if (!state) return true
  const tx = state.transactions?.length ?? 0
  const goals = state.goals?.length ?? 0
  const budgets = Object.keys(state.budgets ?? {}).length
  return tx === 0 && goals === 0 && budgets === 0
}
