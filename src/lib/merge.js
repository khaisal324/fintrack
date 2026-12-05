/**
 * Resolusi konflik sinkronisasi FinTrack.
 *
 * Prinsip: sinkron PER-RECORD, bukan per-blob.
 * Kalau seluruh blob di-overwrite, transaksi yang dibuat di perangkat lain
 * saat perangkat ini offline akan HILANG. Karena itu setiap record punya
 * `updatedAt` (epoch ms) dan merge selalu memilih versi terbaru per id.
 *
 * Penghapusan memakai tombstone (`deletedAt`) agar delete di satu perangkat
 * tidak "di-resurrect" oleh data lama di perangkat lain.
 */

export const TOMBSTONE_MAX_AGE_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

export function nowStamp() {
  return Date.now()
}

/** Record dianggap terhapus bila punya deletedAt. */
export function isDeleted(record) {
  return Boolean(record?.deletedAt)
}

/** Ambil record yang masih hidup (tombstone dibuang). */
export function activeRecords(records = []) {
  return records.filter((r) => !isDeleted(r))
}

/**
 * Buang tombstone yang sudah cukup tua agar database tidak membengkak.
 * Tombstone tetap dipertahankan selama 30 hari supaya perangkat yang
 * offline lama tidak menghidupkan kembali data yang sudah dihapus.
 */
export function pruneTombstones(records = [], now = nowStamp(), maxAgeDays = TOMBSTONE_MAX_AGE_DAYS) {
  const cutoff = now - maxAgeDays * DAY
  return records.filter((r) => !isDeleted(r) || (r.deletedAt ?? 0) > cutoff)
}

/**
 * Gabung dua array record (transaksi / goals / customPresets).
 * Record dengan id sama: versi dengan `updatedAt` terbaru menang.
 */
export function mergeRecords(local = [], remote = []) {
  const map = new Map()

  for (const rec of [...(local ?? []), ...(remote ?? [])]) {
    if (!rec || !rec.id) continue
    const prev = map.get(rec.id)
    if (!prev) {
      map.set(rec.id, rec)
      continue
    }
    const prevAt = prev.updatedAt ?? 0
    const nextAt = rec.updatedAt ?? 0
    map.set(rec.id, pickWinner(prev, rec, prevAt, nextAt))
  }

  return [...map.values()]
}

/**
 * Aturan tie-break saat dua versi memiliki `updatedAt` yang sama
 * (atau sama-sama tidak punya timestamp, mis. data lama sebelum migrasi):
 *
 *  1. Jika salah satunya tombstone (deletedAt), tombstone menang —
 *     mencegah record yang sudah dihapus hidup kembali.
 *  2. Jika keduanya status sama, versi remote (server) menang —
 *     server diperlakukan sebagai sumber kanonik, sehingga hasil merge
 *     deterministik dan identik di semua perangkat.
 */
function pickWinner(a, b, aAt, bAt) {
  if (bAt > aAt) return b
  if (aAt > bAt) return a
  const aDel = Boolean(a?.deletedAt)
  const bDel = Boolean(b?.deletedAt)
  if (bDel && !aDel) return b
  if (aDel && !bDel) return a
  return b
}

/**
 * Gabung dua object key-value yang tiap valuenya punya `updatedAt`
 * (budget per kategori, presetConfig).
 *
 * Key yang hanya ada di satu sisi tetap dipertahankan (sisi lain belum
 * pernah menyentuhnya). Untuk penghapusan, gunakan tombstone
 * (`deletedAt`), bukan sekadar menghilangkan key.
 */
export function mergeMap(local = {}, remote = {}) {
  const out = {}
  const keys = new Set([...Object.keys(local ?? {}), ...Object.keys(remote ?? {})])

  for (const key of keys) {
    const l = local?.[key]
    const r = remote?.[key]
    if (l === undefined) {
      if (r !== undefined) out[key] = r
      continue
    }
    if (r === undefined) {
      out[key] = l
      continue
    }
    const lAt = l?.updatedAt ?? 0
    const rAt = r?.updatedAt ?? 0
    out[key] = pickWinner(l, r, lAt, rAt)
  }

  return out
}

/**
 * Bentuk state kanonik — dipakai juga sebagai migrasi otomatis dari
 * format lama (budget berupa angka biasa, tanpa metadata sinkron).
 */
export function normalizeShape(state) {
  const source = state && typeof state === 'object' ? state : {}
  const budgets = {}
  for (const [key, value] of Object.entries(source.budgets ?? {})) {
    if (value === null || value === undefined) continue
    if (typeof value === 'number') {
      // Format lama: budgets = { makanan: 1500000 }
      budgets[key] = { limit: value, updatedAt: 0 }
    } else if (typeof value === 'object') {
      budgets[key] = {
        limit: Number(value.limit) || 0,
        updatedAt: Number(value.updatedAt) || 0,
        ...(value.deletedAt ? { deletedAt: Number(value.deletedAt) } : {}),
      }
    }
  }

  const presetConfigs = {}
  for (const [key, value] of Object.entries(source.presetConfigs ?? {})) {
    if (!value || typeof value !== 'object') continue
    presetConfigs[key] = {
      needs: Number(value.needs) || 0,
      wants: Number(value.wants) || 0,
      savings: Number(value.savings) || 0,
      updatedAt: Number(value.updatedAt) || 0,
    }
  }

  return {
    transactions: (source.transactions ?? []).map((t) => ({
      ...t,
      updatedAt: Number(t.updatedAt) || 0,
      ...(t.deletedAt ? { deletedAt: Number(t.deletedAt) } : {}),
    })),
    budgets,
    goals: (source.goals ?? []).map((g) => ({
      ...g,
      updatedAt: Number(g.updatedAt) || 0,
      ...(g.deletedAt ? { deletedAt: Number(g.deletedAt) } : {}),
    })),
    customPresets: (source.customPresets ?? []).map((p) => ({
      ...p,
      updatedAt: Number(p.updatedAt) || 0,
      ...(p.deletedAt ? { deletedAt: Number(p.deletedAt) } : {}),
    })),
    presetConfigs,
    activePresetId: source.activePresetId ?? 'rule-503020',
    activePresetUpdatedAt: Number(source.activePresetUpdatedAt) || 0,
  }
}

/**
 * Merge penuh dua state (lokal vs server).
 * Idempoten: merge(merge(a,b), b) === merge(a,b)
 */
export function mergeState(local, remote, now = nowStamp()) {
  const l = normalizeShape(local)
  const r = normalizeShape(remote)

  const transactions = pruneTombstones(mergeRecords(l.transactions, r.transactions), now)
  const goals = pruneTombstones(mergeRecords(l.goals, r.goals), now)
  const customPresets = pruneTombstones(mergeRecords(l.customPresets, r.customPresets), now)

  const remoteIsNewer = (r.activePresetUpdatedAt ?? 0) > (l.activePresetUpdatedAt ?? 0)

  return {
    transactions,
    budgets: mergeMap(l.budgets, r.budgets),
    goals,
    customPresets,
    presetConfigs: mergeMap(l.presetConfigs, r.presetConfigs),
    activePresetId: remoteIsNewer ? r.activePresetId : l.activePresetId,
    activePresetUpdatedAt: Math.max(l.activePresetUpdatedAt ?? 0, r.activePresetUpdatedAt ?? 0),
  }
}

/**
 * Cek apakah dua state identik secara substansi (dipakai untuk deciding
 * apakah perlu push atau tidak).
 */
export function stateEquals(a, b) {
  const sa = normalizeShape(a)
  const sb = normalizeShape(b)

  // Array record diurutkan berdasarkan id agar perbandingan tidak sensitif
  // terhadap urutan. Tanpa ini, merge dengan urutan array berbeda dianggap
  // "berubah" sehingga memicu push yang tidak perlu.
  const canon = (s) => ({
    ...s,
    transactions: [...s.transactions].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)),
    goals: [...s.goals].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)),
    customPresets: [...s.customPresets].sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)),
  })

  return JSON.stringify(canon(sa)) === JSON.stringify(canon(sb))
}

/**
 * Signature ringkas dari state — dipakai sebagai pembanding
 * "apakah state sudah pernah di-push?" untuk mencegah push berulang.
 * Urutan array dinormalisasi agar perbandingan stabil.
 */
export function stateSignature(state) {
  const s = normalizeShape(state)
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  return JSON.stringify({
    transactions: [...s.transactions].sort(byId),
    goals: [...s.goals].sort(byId),
    customPresets: [...s.customPresets].sort(byId),
    budgets: s.budgets,
    presetConfigs: s.presetConfigs,
    activePresetId: s.activePresetId,
  })
}

/**
 * Limit budget dalam bentuk plain (untuk consumed modul budget).
 * Tombstone (pembatalan limit) tidak ikut.
 */
export function budgetLimits(budgets = {}) {
  const out = {}
  for (const [key, value] of Object.entries(budgets ?? {})) {
    if (!value || typeof value !== 'object') continue
    if (value.deletedAt) continue
    out[key] = Number(value.limit) || 0
  }
  return out
}
