/**
 * Selector — membaca data aplikasi dengan memperhitungkan tombstone.
 *
 * Record yang sudah dihapus (deletedAt) tidak boleh muncul di UI maupun
 * di perhitungan budget, tapi tetap disimpan agar penghapusannya bisa
 * disinkronkan ke perangkat lain.
 *
 * Semua fungsi menerima ARRAY (bukan objek state) supaya bisa dipakai
 * sebagai dependency useMemo yang tepat.
 */

/** Transaksi yang masih hidup (belum dihapus). */
export function liveTransactions(transactions = []) {
  return (transactions ?? []).filter((t) => !t.deletedAt)
}

/** Target tabungan yang masih hidup. */
export function liveGoals(goals = []) {
  return (goals ?? []).filter((g) => !g.deletedAt)
}

/** Preset kustom yang masih hidup. */
export function liveCustomPresets(presets = []) {
  return (presets ?? []).filter((p) => !p.deletedAt)
}

/** Transaksi milik satu bulan (untuk tampilan daftar). */
export function transactionsInMonth(transactions = [], monthKeyValue) {
  return liveTransactions(transactions).filter((t) => (t.date ?? '').slice(0, 7) === monthKeyValue)
}
