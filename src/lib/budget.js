import { CATEGORIES, GROUPS, GROUP_ORDER } from './presets.js'
import { pct } from './format.js'

/**
 * Membagi `total` ke dalam `count` bagian dengan pembulatan yang TIDAK
 * bocor: jumlah bagian selalu sama persis dengan `total`.
 */
export function splitEven(total, count) {
  if (count <= 0) return []
  const safeTotal = Math.max(0, Math.round(total))
  const base = Math.floor(safeTotal / count)
  let remainder = safeTotal - base * count
  const out = new Array(count).fill(base)
  for (let i = 0; i < remainder; i += 1) out[i] += 1
  return out
}

/**
 * Menetapkan budget per kategori dalam satu grup.
 * Budget manual (dari user) selalu diprioritaskan; sisa grup dibagi rata
 * ke kategori yang belum punya limit, dengan total tetap pas.
 */
function assignCategoryBudgets(groupBudget, cats, budgets) {
  const out = {}
  // Limit bisa berupa:
  //   - objek { limit, updatedAt, deletedAt? } (format sinkronisasi-aware)
  //   - angka biasa (format lama / input manual)
  // Number(undefined) = NaN, dan perbandingan dengan NaN selalu false,
  // jadi nilai selalu dinormalisasi lebih dulu lewat limitOf().
  const limitOf = (id) => {
    const raw = budgets?.[id]
    const v = typeof raw === 'object' && raw !== null ? Number(raw.limit) : Number(raw)
    if (!Number.isFinite(v)) return 0
    // Tombstone berarti limit ini sengaja dibatalkan user.
    if (typeof raw === 'object' && raw !== null && raw.deletedAt) return 0
    return Math.max(0, Math.round(v))
  }

  const manual = cats.filter((c) => limitOf(c.id) > 0)
  const manualTotal = manual.reduce((s, c) => s + limitOf(c.id), 0)
  const unassigned = cats.filter((c) => limitOf(c.id) <= 0)

  const remaining = Math.max(0, groupBudget - manualTotal)
  const split = splitEven(remaining, unassigned.length)
  unassigned.forEach((c, i) => {
    out[c.id] = split[i] ?? 0
  })
  manual.forEach((c) => {
    out[c.id] = limitOf(c.id)
  })
  return out
}

/**
 * Menghitung alokasi budget berdasarkan preset aktif.
 *
 * contract:
 *   preset   : preset object (builtin atau custom)
 *   config   : konfigurasi per-preset (mis. rasio tabungan pada pay-first)
 *   income   : total pemasukan pada bulan terpilih
 *   expenses : array transaksi pengeluaran pada bulan terpilih
 *   budgets  : { categoryId: limit } untuk mode envelope / zero-based
 */
export function computeAllocation({ preset, config = {}, income = 0, expenses = [], budgets = {} }) {
  const type = preset?.type ?? 'ratio'
  const ratios = normalizeRatios(preset, config)

  const spentByCategory = {}
  let totalExpense = 0
  for (const tx of expenses) {
    if (tx.type !== 'expense') continue
    const amt = Number(tx.amount) || 0
    spentByCategory[tx.categoryId] = (spentByCategory[tx.categoryId] || 0) + amt
    totalExpense += amt
  }
  const totalIncome = Number(income) || 0

  const categoryBudgets = {}
  const groups = {}

  const ensureGroup = (key) => {
    if (!groups[key]) {
      groups[key] = {
        key,
        label: GROUPS[key].label,
        color: GROUPS[key].color,
        desc: GROUPS[key].desc,
        budget: 0,
        spent: 0,
        categories: [],
      }
    }
    return groups[key]
  }
  GROUP_ORDER.forEach(ensureGroup)

  const catsInGroup = (groupKey) => CATEGORIES.filter((c) => c.group === groupKey)

  if (type === 'envelope' || type === 'zero') {
    // Limit per kategori sepenuhnya dari budget manual (amplop / zero-based)
    for (const c of CATEGORIES) {
      const raw = budgets?.[c.id]
      const isDeleted = typeof raw === 'object' && raw !== null && raw.deletedAt
      const v = typeof raw === 'object' && raw !== null ? Number(raw.limit) : Number(raw)
      categoryBudgets[c.id] = !isDeleted && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0
    }
  } else if (type === 'pay-first') {
    // Tabung dulu: tabungan = rasio configurable, sisanya dibagi needs/wants.
    const savingsBudget = Math.round((totalIncome * ratios.savings) / 100)
    const rest = Math.max(0, totalIncome - savingsBudget)
    const needsRatio = ratios.needs || 0
    const wantsRatio = ratios.wants || 0
    const denom = needsRatio + wantsRatio || 1
    const needsBudget = Math.round((rest * needsRatio) / denom)
    const wantsBudget = Math.max(0, rest - needsBudget)
    const groupBudgets = { savings: savingsBudget, needs: needsBudget, wants: wantsBudget }
    for (const gk of GROUP_ORDER) {
      Object.assign(
        categoryBudgets,
        assignCategoryBudgets(groupBudgets[gk], catsInGroup(gk), budgets),
      )
    }
  } else {
    // Aturan proporsional: tiap grup mendapat porsi dari pemasukan.
    for (const gk of GROUP_ORDER) {
      const groupBudget = Math.round((totalIncome * ratios[gk]) / 100)
      Object.assign(
        categoryBudgets,
        assignCategoryBudgets(groupBudget, catsInGroup(gk), budgets),
      )
    }
  }

  // --- Rakit hasil per kategori & grup -------------------------------------
  const categoryRows = CATEGORIES.map((c) => {
    const budget = categoryBudgets[c.id] ?? 0
    const spent = spentByCategory[c.id] ?? 0
    const group = ensureGroup(c.group)
    group.budget += budget
    group.spent += spent
    const row = {
      id: c.id,
      name: c.name,
      icon: c.icon,
      color: c.color,
      group: c.group,
      groupLabel: GROUPS[c.group].label,
      budget,
      spent,
      remaining: budget - spent,
      percent: pct(spent, budget),
      over: spent > budget && budget > 0,
      warning: budget > 0 && spent >= budget * 0.85 && spent <= budget,
      hasBudget: budget > 0,
    }
    group.categories.push(row)
    return row
  })

  const groupRows = GROUP_ORDER.map((gk) => {
    const g = ensureGroup(gk)
    return {
      ...g,
      remaining: g.budget - g.spent,
      percent: pct(g.spent, g.budget),
      over: g.spent > g.budget && g.budget > 0,
    }
  })

  const totalBudget = groupRows.reduce((s, g) => s + g.budget, 0)
  const leftover = totalIncome - totalBudget

  return {
    type,
    ratios,
    totalIncome,
    totalExpense,
    totalBudget,
    balance: totalIncome - totalExpense,
    leftover,
    groups: groupRows,
    categories: categoryRows,
    spentByCategory,
  }
}

/**
 * Rasio effective dari preset + config override.
 * - pay-first  : hanya `savings` yang diatur user; needs/wants diturunkan
 *                dari sisa 100% secara proporsional terhadap preset dasar.
 * - ratio      : taken dari config (selalu sudah total 100% karena hasil
 *                rebalanceRatios), dinormalkan sebagai jaring pengaman.
 */
export function normalizeRatios(preset, config = {}) {
  const base = preset?.ratios ?? { needs: 0, wants: 0, savings: 0 }
  const type = preset?.type

  if (type === 'pay-first') {
    const savings = clampInt(config.savings ?? base.savings, 0, 100)
    const rest = 100 - savings
    const n = Number(base.needs) || 0
    const w = Number(base.wants) || 0
    const denom = n + w || 1
    const needs = Math.round((rest * n) / denom)
    const wants = rest - needs
    return { needs, wants, savings }
  }

  let ratios = {
    needs: Number(config.needs ?? base.needs) || 0,
    wants: Number(config.wants ?? base.wants) || 0,
    savings: Number(config.savings ?? base.savings) || 0,
  }
  const sum = ratios.needs + ratios.wants + ratios.savings
  if (sum > 0 && Math.abs(sum - 100) > 0.5) {
    const n = Math.round((ratios.needs / sum) * 100)
    const w = Math.round((ratios.wants / sum) * 100)
    ratios = { needs: n, wants: w, savings: 100 - n - w }
  }
  return ratios
}

/**
 * Rebalance saat user mengubah SATU rasio.
 * Dua rasio lainnya menyerap selisih secara proporsional agar total
 * selalu tepat 100% dan intent user tetap terjaga.
 */
export function rebalanceRatios(current, changedKey, newValue) {
  const value = clampInt(newValue, 0, 100)
  const others = GROUP_ORDER.filter((k) => k !== changedKey)
  const result = { ...current, [changedKey]: value }
  const remaining = 100 - value
  const othersSum = others.reduce((s, k) => s + (Number(current[k]) || 0), 0)

  if (othersSum <= 0) {
    const split = splitEven(remaining, others.length)
    others.forEach((k, i) => {
      result[k] = split[i] ?? 0
    })
    return result
  }

  let assigned = 0
  others.forEach((k, i) => {
    if (i === others.length - 1) {
      result[k] = remaining - assigned
    } else {
      result[k] = Math.round((remaining * (Number(current[k]) || 0)) / othersSum)
      assigned += result[k]
    }
  })
  return result
}

function clampInt(value, min, max) {
  const n = Number(value)
  if (!Number.isFinite(n)) return min
  return Math.min(max, Math.max(min, Math.round(n)))
}

/** Rekomendasi alokasi budget per kategori dari pemasukan (untuk helper) */
export function suggestBudgets({ preset, config, income }) {
  const ratios = normalizeRatios(preset, config)
  const result = {}
  const type = preset?.type
  if (type === 'envelope' || type === 'zero') return result
  for (const gk of GROUP_ORDER) {
    const cats = CATEGORIES.filter((c) => c.group === gk)
    const groupBudget = Math.round((income * ratios[gk]) / 100)
    const split = splitEven(groupBudget, cats.length)
    cats.forEach((c, i) => {
      result[c.id] = split[i] ?? 0
    })
  }
  return result
}

/** Kategori yang paling boros (over budget) */
export function overBudgetCategories(allocation) {
  return allocation.categories.filter((c) => c.over)
}
